// Betta session server. Owns the session: stage, players, their inputs
// and genomes, the shared wall-breaking effort, and timers. The screen owns
// the simulation; steering input is only relayed to it.
//
// Run with Node 24 type stripping: `node server/index.ts` (`--https` reuses
// the certificates `next dev --experimental-https` generates).

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer as createHttpServer, type RequestListener } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { Server, type Socket } from "socket.io";
import { lanAddresses } from "../lib/lan.ts";
import {
  CALL_MS,
  CAUGHT_MS,
  GROW_MS,
  DARK_MS,
  DEFAULT_ROOM,
  FILL_HOLD_MS,
  FILL_MS,
  FEED_MS,
  GRID_MS,
  LOOK_CRACK_DEG,
  LOOK_PUSH_DEG,
  LOOK_MAX_MS,
  LOOK_MIN_MS,
  LOOK_PRESSURE,
  OPEN_INTRO_MS,
  START_WINDOW_MS,
  OPEN_MS,
  REVEAL_HOLD_MS,
  STIR_TAPS,
  TAPS_PER_PLAYER,
  STAGES,
  SCENES,
  BLANK_GENOME,
  type AdminCommand,
  type ClientToServer,
  type FeedEvent,
  type Genome,
  type Phase,
  type ReactionKind,
  type Scene,
  type ServerToClient,
  type SessionState,
  type Stage,
  type Wake,
  WAKE_BEAT_MS,
  WAKE_BEATS,
} from "../lib/protocol.ts";
import { genomeFromFeed } from "../lib/genome.ts";
import { feedStats, type FeedStats } from "../lib/stats.ts";
import { createGridLayout } from "../lib/gridLayout.ts";
import { feedGap, feedStep, lookAt, newBrain, startDelay, steerAt, wholeFeed, type Brain } from "./bots.ts";

const PORT = Number(process.env.PORT) || 4000;
const ROOM = process.env.ROOM || DEFAULT_ROOM;
/** Unset = anyone on the screen route may send admin commands (fine on a local network). */
const ADMIN_KEY = process.env.ADMIN_KEY || "";
/** A disconnected player's betta fades and leaves the room after this long (kept in `departed` until the round resets). */
const FADE_MS = Number(process.env.FADE_MS) || 3 * 60_000;
const BROADCAST_MS = 100;
/** Let the final in-flight batch land without extending the creation clock. */
const FEED_GRACE_MS = 750;
const MAX_FEED_EVENTS = 10_000;
/** Reconnect backlog still scores, but only current gestures animate. */
const REACTION_FRESH_MS = 1500;
const IDLE_REACTION_MS = 1800;
/** Grid stage auto-break; env override is for tests. */
const GRID_TIMEOUT_MS = Number(process.env.GRID_MS) || GRID_MS;
/** Comma-separated page origins allowed to connect, e.g. the Vercel URL. Unset = any. */
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean);

// ---------------------------------------------------------------- session

type Player = {
  id: string;
  socketId: string | null;
  lastSeen: number;
  phase: Phase;
  feed: FeedEvent[];
  feedDone: boolean;
  feedStartedAt: number | null;
  feedIds: Set<string>;
  genome: Genome | null;
  released: boolean;
  slot: number | null;
  openUntil: number | null;
  effort: number;
  broken: boolean;
  helping: number | null;
  /** Epoch ms of the last idle (dwell) reaction, so scrolling shows one face at a time. */
  idleAt: number;
  /** Grid stage, wake: degrees looked around since `look` began, the last look, and whether it cracked the glass. */
  restless: number;
  /** Degrees looked around since `go` not yet counted as a push (LOOK_PUSH_DEG each). */
  lookPush: number;
  look: { yaw: number; pitch: number } | null;
  stirred: boolean;
  /** When the grown betta shows on the projection and the phone (protocol CAUGHT_MS). */
  revealAt: number | null;
  neon: number | null;
  /** For the betta card: the feed's counts (when it ends), taps on glass, meetings in the open tank, which cell it was to break. */
  feedStats: FeedStats | null;
  taps: number;
  met: number;
  breakRank: number | null;
  /** A bot (server/bots.ts, the screen's B key): no phone, always here, driven by the bot tick. */
  bot: Brain | null;
};

const session = {
  roundId: randomUUID(),
  stage: "lobby" as Stage,
  players: new Map<string, Player>(),
  deadline: null as number | null,
  /** Player count the grid layout is built for; only grows during a round so cells keep their place. */
  gridSize: 0,
  stageAt: Date.now(),
  fillAt: null as number | null,
  /** Grid stage: the wake-up beat before the glass can be tapped (protocol WAKE_BEATS). */
  wake: null as Omit<Wake, "pressure"> | null,
  /** Players gone longer than FADE_MS: off the projection, but their betta waits for them until the round resets. */
  departed: new Map<string, Player>(),
  /** Paused for filming (admin `pause`): epoch ms it paused at, or null while the work runs. */
  pausedAt: null as number | null,
  /** Scenes started over so far (admin `scene`), and the last one: the clients key their views by it. */
  take: 0,
  takeScene: null as Scene | null,
};

/**
 * The session's clock: stands still while paused, so whatever happens then (a
 * phone reconnecting) is stamped at the pause. Every stored time is session time;
 * only `serverNow` is the wall clock, for the clients' clock offset.
 */
function sessionNow() {
  return session.pausedAt ?? Date.now();
}

/**
 * Pause or resume the whole work, for filming. While paused the room's timers
 * stand still and every input is ignored (phones' and admin's, but this). On
 * resume every stored time moves on by the pause, so the work goes on from the
 * very moment it stopped; the clients' wall clocks need no change.
 */
function setPaused(on: boolean) {
  if (on === (session.pausedAt !== null)) return;
  if (on) {
    session.pausedAt = Date.now();
    console.log("paused");
  } else {
    const by = Date.now() - session.pausedAt!;
    session.pausedAt = null;
    shiftTimes(by);
    console.log(`resumed after ${(by / 1000).toFixed(1)} s`);
  }
  broadcastNow();
}

/** Every stored session time moves on by `by` ms: the pause it spent is skipped. */
function shiftTimes(by: number) {
  const later = (at: number | null) => (at === null ? null : at + by);
  session.stageAt += by;
  session.fillAt = later(session.fillAt);
  session.deadline = later(session.deadline);
  if (session.wake) session.wake = { ...session.wake, at: session.wake.at + by };
  for (const player of [...session.players.values(), ...session.departed.values()]) {
    player.lastSeen += by;
    player.feedStartedAt = later(player.feedStartedAt);
    player.openUntil = later(player.openUntil);
    player.revealAt = later(player.revealAt);
    if (player.idleAt) player.idleAt += by;
    if (player.bot) {
      player.bot.startAt = later(player.bot.startAt);
      player.bot.nextAt += by;
    }
  }
}

/** At once, not batched: the screen and the phones freeze (and pick up, or start over) the moment this lands. */
function broadcastNow() {
  if (broadcastTimer) clearTimeout(broadcastTimer);
  broadcastTimer = null;
  io.emit("state", snapshot());
}

/** From `born` on, the room is past the feed: nobody scrolls one any more. */
const pastFeed = (stage: Stage) => stage === "born" || stage === "grid" || stage === "open";

/** Players who have a betta: the ones who can push walls and swim. */
const withGenome = () => [...session.players.values()].filter((p) => p.genome);

function newPlayer(id: string): Player {
  return {
    id,
    socketId: null,
    lastSeen: sessionNow(),
    phase: "waiting",
    feed: [],
    feedDone: false,
    feedStartedAt: null,
    feedIds: new Set(),
    genome: null,
    released: false,
    slot: null,
    openUntil: null,
    effort: 0,
    broken: false,
    helping: null,
    idleAt: 0,
    restless: 0,
    lookPush: 0,
    look: null,
    stirred: false,
    revealAt: null,
    neon: null,
    feedStats: null,
    taps: 0,
    met: 0,
    breakRank: null,
    bot: null,
  };
}

/** In the room: a phone connected, or a bot. */
const here = (p: Player) => p.socketId !== null || p.bot !== null;

// ---------------------------------------------------------------- grid cells

/** Grid stage: the cells that have to be broken, one per grown betta with a seat. */
const cells = () => withGenome().filter((p) => p.slot !== null);
const closedCells = () => cells().filter((p) => !p.broken);
const cellAt = (slot: number | null) => slot === null ? undefined : cells().find((p) => p.slot === slot);
/** Out of its cell (or never had one): its taps go to whichever cell it is helping. */
const isFree = (p: Player) => p.genome !== null && (p.broken || p.slot === null);

/** The closed cell nearest to `from` (a slot), or any closed one. */
function nearestClosed(from: number | null): number | null {
  const closed = closedCells();
  if (!closed.length) return null;
  if (from === null) return closed[0].slot;
  const { slots } = createGridLayout(Math.max(1, session.gridSize));
  const origin = slots[from];
  const distance = (slot: number) => Math.hypot(slots[slot].x - origin.x, slots[slot].y - origin.y);
  return closed.map((p) => p.slot!).sort((a, b) => distance(a) - distance(b))[0];
}

/** A cell gives way: its betta is out, and everyone who was on it moves to the nearest closed one. */
function breakCell(owner: Player) {
  owner.broken = true;
  owner.effort = TAPS_PER_PLAYER;
  owner.breakRank = cells().filter((p) => p.broken).length;
  if (!closedCells().length) {
    console.log("walls down: every cell broken");
    setStage("open");
    return;
  }
  for (const player of session.players.values()) {
    if (isFree(player) && (player === owner || player.helping === owner.slot || cellAt(player.helping)?.broken !== false)) {
      player.helping = nearestClosed(owner.slot);
    }
  }
}

// ---------------------------------------------------------------- wake

/** Seated visitors whose phones are here: the ones the room waits for while they look around. */
const watching = () => closedCells().filter(here);

/** Share of them whose glass has cracked from looking around. */
function wakePressure() {
  const room = watching();
  return room.length ? room.filter((p) => p.stirred).length / room.length : 1;
}

function setBeat(beat: Wake["beat"]) {
  session.wake = { beat, at: sessionNow() };
  // The grid's clock starts with the last line, when the glass can be tapped.
  if (beat === "go") session.deadline = sessionNow() + GRID_TIMEOUT_MS;
  console.log(`wake → ${beat}`);
  scheduleBroadcast();
}

function nextBeat() {
  const index = session.wake ? WAKE_BEATS.indexOf(session.wake.beat) : -1;
  if (index < WAKE_BEATS.length - 1) setBeat(WAKE_BEATS[index + 1]);
}

const wrapDeg = (deg: number) => ((deg % 360) + 540) % 360 - 180;
/** Facing its own front glass: where a crack from looking around shows on the phone. */
const FRONT_YAW = 40;
const FRONT_PITCH = 35;
/** One look sample counts for at most this many degrees, so a jump or a recalibration doesn't crack it. */
const MAX_LOOK_STEP = 30;

function setGenome(player: Player, genome: Genome) {
  player.genome = genome;
  // A late visitor who finishes while the tank is open swims in right away.
  if (session.stage === "open") player.openUntil = Math.max(sessionNow(), session.stageAt + OPEN_INTRO_MS) + OPEN_MS;
}

/** Reserve once, before the visitor presses OK; slots survive reconnects. */
function reserveSeat(player: Player) {
  if (player.slot !== null || (session.stage !== "input" && session.stage !== "born")) return;
  const seated = [...session.players.values()].filter((p) => p.slot !== null).length;
  session.gridSize = Math.max(session.gridSize, seated + 1);
  const taken = new Set([...session.players.values()].map((p) => p.slot));
  const free = createGridLayout(Math.max(1, session.gridSize)).slots
    .map((_, index) => index).filter((index) => !taken.has(index));
  player.slot = free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function release(player: Player) {
  if (!player.genome || player.released) return;
  player.released = true;
  reserveSeat(player);
}

function finishFeed(player: Player, grown = false) {
  if (player.feedDone) return;
  player.feedDone = true;
  // The phone says it's all caught up, goes dark, then the betta shows here and there at once.
  // Grown at once (`grown`: a dropped phone, a late or no start, a late arrival): an adult now,
  // its cell glowing in its neon from now on like everyone's did.
  player.revealAt = grown ? sessionNow() - GROW_MS : sessionNow() + CAUGHT_MS + DARK_MS;
  setGenome(player, player.feed.length || player.feedStartedAt !== null ? genomeFromFeed(player.feed) : BLANK_GENOME);
  player.feedStats = feedStats(player.feed);
  pickNeon(player);
  release(player);
  player.phase = session.stage === "open" ? "free" : "caged";
  scheduleBroadcast();
}

/** 0–1 from a string, the same everywhere. */
function hash01(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Candidate neon hues, every 5°. */
const NEON_STEPS = 72;

/**
 * A visitor's neon, once their betta's colour is known: the hue farthest from
 * every neon already given out this round, where a neon counts for more the more
 * alike that betta's body colour is to this one's (two white bettas are alike),
 * so two bettas that look alike never also glow alike. It never changes after.
 */
function pickNeon(player: Player) {
  if (player.neon !== null || !player.genome) return;
  const me = player.genome;
  const others = [...session.players.values()].filter((p) => p !== player && p.neon !== null && p.genome);
  const around = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
  /** 1 for bettas that look alike, down to 0 for ones half the wheel apart (or white and coloured). */
  const alike = (g: Genome) => (!!g.blank !== !!me.blank ? 0 : g.blank ? 1 : Math.max(0, 1 - around(g.hue, me.hue) / 0.25));
  let best = 0;
  let bestScore = -1;
  // Start where this round and visitor say, so the first one isn't always red.
  const start = Math.floor(hash01(`${session.roundId}:${player.id}`) * NEON_STEPS);
  for (let i = 0; i < NEON_STEPS; i++) {
    const hue = ((start + i) % NEON_STEPS) / NEON_STEPS;
    const score = Math.min(1, ...others.map((p) => around(hue, p.neon!) / (0.4 + 0.6 * alike(p.genome!))));
    if (score > bestScore) { bestScore = score; best = hue; }
  }
  player.neon = best;
}

/**
 * Past the feed, a visitor without a betta gets one now, grown: from what they
 * did in the feed so far, or blank (white) if they did none. So the room's
 * pull back finds every betta an adult, and anyone who comes in later joins
 * where the projection is.
 */
function settle(player: Player) {
  if (player.genome || !pastFeed(session.stage)) return;
  finishFeed(player, true);
}

const reactionFor: Partial<Record<FeedEvent["kind"], ReactionKind>> = {
  like: "heart", tap: "happy", accept: "happy", decline: "mad",
  reply: "message", post: "share", share: "share", close: "serious", ignore: "sad",
};

function isDone(player: Player) {
  return player.feedDone;
}

/** Phase a player who is with the group should be in for the current stage. */
function phaseForStage(stage: Stage): Phase {
  if (stage === "lobby") return "waiting";
  if (stage === "input") return "input";
  if (stage === "open") return "free";
  return "caged";
}

function setStage(stage: Stage) {
  session.stage = stage;
  session.stageAt = sessionNow();
  session.deadline = null;
  session.fillAt = null;
  session.wake = null;
  if (stage === "input") session.gridSize = Math.max(session.gridSize, session.players.size);
  for (const player of session.players.values()) settle(player);
  // Everyone is grown: placeholders fill every other cell while the camera pulls back, then the full grid holds.
  if (stage === "born") {
    session.fillAt = sessionNow();
    session.deadline = session.fillAt + FILL_MS + FILL_HOLD_MS;
  }

  for (const player of session.players.values()) {
    if (stage === "input") {
      reserveSeat(player);
      player.openUntil = null;
      // A bot starts its feed a few seconds after the phones ring.
      if (player.bot) player.bot.startAt = session.stageAt + CALL_MS + startDelay();
    }
    // Late arrivals keep scrolling their own feed as the room advances.
    if (stage !== "lobby" && player.phase === "input" && !player.genome) continue;
    if (player.phase !== "fading" || stage === "input") player.phase = phaseForStage(stage);
  }

  // Also at `born`, for the pull back started over from later on (admin `scene`).
  if (stage === "input" || stage === "born" || stage === "grid") {
    for (const player of session.players.values()) {
      player.effort = 0;
      player.broken = false;
      player.helping = null;
      player.restless = 0;
      player.lookPush = 0;
      player.look = null;
      player.stirred = false;
      player.taps = 0;
      player.breakRank = null;
      if (stage === "input") player.met = 0;
    }
  }
  if (stage === "grid") {
    // No deadline yet: it starts with the wake's last line (setBeat "go").
    session.wake = { beat: WAKE_BEATS[0], at: sessionNow() };
    for (const player of session.players.values()) if (isFree(player)) player.helping = nearestClosed(null);
  }
  if (stage === "open") {
    for (const player of session.players.values()) if (player.genome) player.openUntil = sessionNow() + OPEN_INTRO_MS + OPEN_MS;
  }
  console.log(`stage → ${stage}`);
  scheduleBroadcast();
}

function reset() {
  session.roundId = randomUUID();
  // Keep who is connected, clear everything they did.
  for (const [id, player] of session.players) {
    if (!here(player)) session.players.delete(id);
    else session.players.set(id, { ...newPlayer(id), socketId: player.socketId, bot: player.bot });
  }
  session.gridSize = 0;
  session.departed.clear();
  setStage("lobby");
}

/**
 * Start one scene over (admin `scene`, the screen's keys 1–5), on the screen and
 * every phone at once: they key their views by `take`, so each starts its own
 * part of the scene from the top, on the times set here.
 *
 *   input  a new round: every feed, betta and neon is gone, seats stay; the
 *          projection dives in again and the phones ring after CALL_MS
 *   grow   bettas and neons stay; any feed still going ends now, and every
 *          phone shows "you're all caught up!" at once, then every betta grows up
 *   born   the pull back over the filling grid
 *   grid   the walls go up and the wake starts over
 *   open   the open tank (bettas start where the grid last left them)
 */
function restartScene(scene: Scene) {
  session.take++;
  session.takeScene = scene;
  console.log(`scene → ${scene} (take ${session.take})`);
  const everyone = () => session.players.values();
  if (scene === "input") {
    session.roundId = randomUUID();
    for (const [id, player] of session.players) {
      session.players.set(id, { ...newPlayer(id), socketId: player.socketId, lastSeen: player.lastSeen, slot: player.slot, bot: player.bot });
    }
    session.departed.clear();
    setStage("input");
    return;
  }
  if (scene === "grow") {
    setStage("input");
    // As if the call and the wait for late starters were long over: the room moves on to
    // the pull back as soon as every betta is an adult (the input tick).
    session.stageAt = sessionNow() - CALL_MS - START_WINDOW_MS;
    const now = sessionNow();
    for (const player of everyone()) {
      if (!player.feedDone) finishFeed(player);
      player.revealAt = now + CAUGHT_MS + DARK_MS;
      player.phase = "caged";
    }
    return;
  }
  for (const player of everyone()) {
    player.openUntil = null;
    if (scene === "open") player.met = 0;
  }
  setStage(scene);
}

function runAdmin(command: AdminCommand) {
  if (command.cmd === "pause") {
    setPaused(command.on);
    return;
  }
  if (command.cmd === "scene") {
    if (!SCENES.includes(command.scene)) return;
    // Paused: the pause so far is skipped and it pauses again from now, so the scene's
    // times are this moment's and it waits on its first frame for the resume.
    if (session.pausedAt !== null) {
      shiftTimes(Date.now() - session.pausedAt);
      session.pausedAt = Date.now();
    }
    restartScene(command.scene);
    broadcastNow();
    return;
  }
  if (session.pausedAt !== null) return;
  switch (command.cmd) {
    case "next": {
      // During the wake, step through its beats first.
      if (session.stage === "grid" && session.wake && session.wake.beat !== "go") {
        nextBeat();
        break;
      }
      const index = STAGES.indexOf(session.stage);
      if (index < STAGES.length - 1) setStage(STAGES[index + 1]);
      break;
    }
    case "goto":
      if (STAGES.includes(command.stage)) setStage(command.stage);
      break;
    case "reset":
      reset();
      break;
    case "prune":
      for (const [id, player] of session.players) if (!here(player)) session.players.delete(id);
      scheduleBroadcast();
      break;
    case "addBots":
      addBots(Math.min(Math.max(0, Math.floor(Number(command.count) || 0)), MAX_BOTS - botCount()));
      break;
    case "dropBots":
      for (const [id, player] of session.players) if (player.bot) session.players.delete(id);
      console.log("bots gone");
      scheduleBroadcast();
      break;
  }
}

function snapshot(): SessionState {
  return {
    roundId: session.roundId,
    serverNow: Date.now(),
    room: ROOM,
    stage: session.stage,
    players: [...session.players.values()].map((p) => ({
      id: p.id,
      connected: here(p),
      phase: p.phase,
      done: isDone(p),
      feedStartedAt: p.feedStartedAt,
      genome: p.genome,
      released: p.released,
      slot: p.slot,
      openUntil: p.openUntil,
      effort: Math.round(p.effort),
      broken: p.broken,
      helping: p.helping,
      stirred: p.stirred,
      revealAt: p.revealAt,
      neon: p.neon,
      stats: p.feedStats && {
        ...p.feedStats,
        taps: p.taps,
        met: p.met,
        breakRank: p.breakRank,
        cells: cells().length,
      },
    })),
    effort: {
      total: cells().reduce((sum, p) => sum + Math.min(TAPS_PER_PLAYER, p.effort), 0),
      threshold: cells().length * TAPS_PER_PLAYER,
    },
    stageAt: session.stageAt,
    deadline: session.deadline,
    fillAt: session.fillAt,
    gridSize: Math.max(1, session.gridSize),
    wake: session.wake && { ...session.wake, pressure: wakePressure() },
    pausedAt: session.pausedAt,
    take: session.take,
    takeScene: session.takeScene,
  };
}

// ---------------------------------------------------------------- transport

const keyPath = "certificates/localhost-key.pem";
const certPath = "certificates/localhost.pem";

// In `pnpm dev:mobile` Next may still be generating the certificates.
async function waitForCertificates(ms = 20_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (existsSync(keyPath) && existsSync(certPath)) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

const handler: RequestListener = (_req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("betta server ok\n");
};

const secure = process.argv.includes("--https") && (await waitForCertificates());
const httpServer = secure
  ? createHttpsServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, handler)
  : createHttpServer(handler);

type Data = { role?: "phone" | "screen"; playerId?: string; admin?: boolean };
const io = new Server<ClientToServer, ServerToClient, Record<string, never>, Data>(httpServer, {
  cors: { origin: ALLOWED_ORIGINS?.length ? ALLOWED_ORIGINS : "*" },
});

let broadcastTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleBroadcast() {
  if (broadcastTimer) return;
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    io.emit("state", snapshot());
  }, BROADCAST_MS);
}

function playerOf(socket: Socket<ClientToServer, ServerToClient, Record<string, never>, Data>) {
  const id = socket.data.playerId;
  const player = id ? session.players.get(id) : undefined;
  return player?.socketId === socket.id ? player : undefined;
}

io.on("connection", (socket) => {
  socket.on("hello", (hello) => {
    if (hello.room !== ROOM) {
      socket.emit("rejected", { reason: `unknown room "${hello.room}"` });
      socket.disconnect(true);
      return;
    }

    if (hello.role === "screen") {
      socket.data.role = "screen";
      socket.data.admin = !ADMIN_KEY || hello.adminKey === ADMIN_KEY;
      socket.join("screens");
      socket.emit("state", snapshot());
      return;
    }

    socket.data.role = "phone";
    socket.data.playerId = hello.playerId;
    let player = session.players.get(hello.playerId);
    // Back after a long time away: the same betta, unless its seat went to someone else.
    const returning = player ? undefined : session.departed.get(hello.playerId);
    if (returning) {
      session.departed.delete(returning.id);
      if (returning.slot !== null && [...session.players.values()].some((p) => p.slot === returning.slot)) returning.slot = null;
      returning.phase = returning.genome ? phaseForStage(session.stage) : session.stage === "lobby" ? "waiting" : "input";
      session.players.set(returning.id, returning);
      player = returning;
      console.log(`↩ phone ${player.id.slice(0, 6)} (${session.players.size})`);
    } else if (!player) {
      player = newPlayer(hello.playerId);
      // Joining after the group input has started: do the input alone.
      player.phase = session.stage === "lobby" ? "waiting" : "input";
      session.players.set(player.id, player);
      console.log(`+ phone ${player.id.slice(0, 6)} (${session.players.size})`);
    } else if (player.phase === "fading") {
      player.phase = phaseForStage(session.stage);
    }
    player.socketId = socket.id;
    player.lastSeen = sessionNow();
    reserveSeat(player);
    settle(player);
    socket.emit("state", snapshot());
    scheduleBroadcast();
  });

  socket.on("admin", (command) => {
    if (socket.data.role !== "screen" || !socket.data.admin) return;
    runAdmin(command);
  });

  socket.on("feed", ({ roundId, events, start, done }) => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (roundId !== session.roundId || !player) return;
    takeFeed(player, events, start, done);
  });

  // A tap (or a shake) goes to the player's own glass, or, once they are out, to the cell they are helping.
  socket.on("effort", ({ amount }) => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (player) takeEffort(player, amount);
  });

  socket.on("help", ({ slot }) => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (!player || session.stage !== "grid" || !isFree(player)) return;
    const cell = cellAt(Number.isInteger(slot) ? slot : null);
    if (!cell || cell.broken || player.helping === cell.slot) return;
    player.helping = cell.slot;
    scheduleBroadcast();
  });

  // Inside the cell: relayed to the projection (the cell shakes as its visitor
  // looks around); during the wake it also adds up, and cracks the glass.
  socket.on("look", (look) => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (player) takeLook(player, Number(look?.yaw), Number(look?.pitch));
  });

  socket.on("release", () => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (!player) return;
    release(player);
    scheduleBroadcast();
  });

  // The projection saw two bettas meet in the open tank.
  socket.on("met", (pair) => {
    if (session.pausedAt !== null) return;
    if (socket.data.role !== "screen" || !socket.data.admin || session.stage !== "open") return;
    const a = session.players.get(String(pair?.a)), b = session.players.get(String(pair?.b));
    if (!a || !b || a === b) return;
    a.met += 1;
    b.met += 1;
    // Each phone hears it too (a bubble).
    if (a.socketId) io.to(a.socketId).emit("met", { with: b.id });
    if (b.socketId) io.to(b.socketId).emit("met", { with: a.id });
    scheduleBroadcast();
  });

  socket.on("steer", (steer) => {
    if (session.pausedAt !== null) return;
    const player = playerOf(socket);
    if (!player || !player.genome) return;
    io.to("screens").emit("steer", { ...steer, playerId: player.id });
  });

  socket.on("disconnect", () => {
    const player = playerOf(socket);
    if (!player || player.socketId !== socket.id) return;
    if (session.stage === "lobby" && player.phase === "waiting" && player.slot === null
      && player.feedStartedAt === null && !player.genome) {
      session.players.delete(player.id);
      scheduleBroadcast();
      return;
    }
    player.socketId = null;
    player.lastSeen = sessionNow();
    if (session.stage === "open" && player.genome) player.phase = "fading";
    console.log(`- phone ${player.id.slice(0, 6)}`);
    scheduleBroadcast();
  });
});

/** Push on a player's own glass, or, once they are out, the cell they are helping. */
function pushGlass(player: Player, taps: number) {
  if (isFree(player) && cellAt(player.helping)?.broken !== false) player.helping = nearestClosed(player.slot);
  const cell = isFree(player) ? cellAt(player.helping) : player;
  if (!cell || cell.broken) return;
  cell.effort += taps;
  player.taps += taps;
  if (cell.effort >= TAPS_PER_PLAYER) breakCell(cell);
  scheduleBroadcast();
}

/** A feed batch, from a phone or a bot: the events count toward the betta, current gestures show on the projection. */
function takeFeed(player: Player, events: FeedEvent[], start?: boolean, done?: boolean) {
  if (player.feedDone || player.phase !== "input") return;
  const now = sessionNow();
  if (start && player.feedStartedAt === null) player.feedStartedAt = now;
  if (player.feedStartedAt === null) return;
  const elapsed = now - player.feedStartedAt;
  if (elapsed > FEED_MS + FEED_GRACE_MS) {
    finishFeed(player);
    return;
  }
  for (const event of (Array.isArray(events) ? events : []).slice(0, 500)) {
    if (!event || !Number.isFinite(event.t) || event.t < 0 || event.t > FEED_MS
      || event.t > elapsed + 1000 || !["dwell", "tap", "ignore", "like", "accept", "decline", "reply", "close", "post", "share", "scroll", "story"].includes(event.kind)
      || !["brag", "mood", "friend", "stranger", "self", "hate"].includes(event.tag)
      || (event.ms !== undefined && (!Number.isFinite(event.ms) || event.ms < 0 || event.ms > FEED_MS))
      || (event.hue !== undefined && (!Number.isFinite(event.hue) || event.hue < 0 || event.hue > 1))) continue;
    const id = event.id ?? JSON.stringify([event.kind, event.tag, event.t, event.ms, event.hue]);
    if (player.feedIds.has(id) || player.feed.length >= MAX_FEED_EVENTS) continue;
    player.feedIds.add(id);
    player.feed.push(event);
    if (elapsed - event.t > REACTION_FRESH_MS) continue;
    // Just scrolling is a reaction too: a blank face, at most one per IDLE_REACTION_MS.
    const idle = event.kind === "dwell";
    const kind = idle ? "serious" : event.intent === true ? reactionFor[event.kind] : undefined;
    if (!kind || (idle && now - player.idleAt < IDLE_REACTION_MS)) continue;
    if (idle) player.idleAt = now;
    io.to("screens").emit("reaction", { roundId: session.roundId, playerId: player.id, kind });
  }
  if (done && elapsed >= FEED_MS) finishFeed(player);
  scheduleBroadcast();
}

/** Taps on the glass (or a shake), from a phone or a bot. */
function takeEffort(player: Player, amount: unknown) {
  if (session.stage !== "grid" || !player.genome || session.wake?.beat !== "go") return;
  const taps = Math.min(3, Math.max(0, Math.round(Number(amount) || 0)));
  if (taps) pushGlass(player, taps);
}

/**
 * Where a visitor in their cell looks, from a phone or a bot: relayed to the projection
 * (the cell shakes as they look around); during the wake it also adds up, and cracks the glass.
 */
function takeLook(player: Player, yaw: number, pitch: number) {
  if (session.stage !== "grid" || !player.genome || player.slot === null || player.broken) return;
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch) || Math.abs(yaw) > 1e5 || Math.abs(pitch) > 90) return;
  const beat = session.wake?.beat;
  // From `go`, looking around pushes the glass too: every LOOK_PUSH_DEG, one tap.
  if (beat === "go" && player.look) {
    const step = Math.abs(yaw - player.look.yaw) + Math.abs(pitch - player.look.pitch);
    player.lookPush += Math.min(MAX_LOOK_STEP, step);
    const taps = Math.floor(player.lookPush / LOOK_PUSH_DEG);
    if (taps > 0) {
      player.lookPush -= taps * LOOK_PUSH_DEG;
      pushGlass(player, taps);
    }
  }
  if ((beat === "look" || beat === "escape") && !player.stirred) {
    if (player.look) {
      const step = Math.abs(yaw - player.look.yaw) + Math.abs(pitch - player.look.pitch);
      player.restless += Math.min(MAX_LOOK_STEP, step);
    }
    if (player.restless >= LOOK_CRACK_DEG && Math.abs(wrapDeg(yaw)) < FRONT_YAW && Math.abs(pitch) < FRONT_PITCH) {
      player.stirred = true;
      player.effort = Math.max(player.effort, STIR_TAPS);
      scheduleBroadcast();
    }
  }
  player.look = { yaw, pitch };
  io.to("screens").emit("look", { yaw, pitch, playerId: player.id });
}

// ---------------------------------------------------------------- bots

/** At most this many bots in the room. */
const MAX_BOTS = 48;
const BOT_TICK_MS = 100;
const botCount = () => [...session.players.values()].filter((p) => p.bot).length;

/**
 * Bots come in (the screen's B): where the room is, like a phone opening the page now.
 * In the lobby they wait; in the feed they start theirs a few seconds on; after the
 * feed they grow up at once from a whole feed done in one go.
 */
function addBots(count: number) {
  const now = sessionNow();
  // Each takes its own share of cold to warm, in no order, so the colours spread.
  const warmth = Array.from({ length: count }, (_, i) => (i + Math.random()) / count).sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) {
    const player = newPlayer(randomUUID());
    const brain = newBrain(warmth[i]);
    player.bot = brain;
    player.phase = session.stage === "lobby" ? "waiting" : "input";
    if (session.stage === "input") brain.startAt = Math.max(now, session.stageAt + CALL_MS) + startDelay();
    if (pastFeed(session.stage)) {
      player.feed = wholeFeed(brain);
      player.feedStartedAt = now - FEED_MS;
    }
    session.players.set(player.id, player);
    reserveSeat(player);
    settle(player);
  }
  console.log(`+ ${count} bots (${botCount()})`);
  scheduleBroadcast();
}

/** The bots' own clock (s): runs only while the work does, so their looking carries on smoothly after a pause. */
let botClock = 0;

// Bots do what a visitor would, where the room is: scroll their feed, then look around their
// cell until the glass cracks, and tap it (and others') once the question is asked; in the open
// tank they steer from the intro's end on, and keep on through the cards (a visitor's betta
// replays their steering then), so they swim the whole time.
setInterval(() => {
  if (session.pausedAt !== null) return;
  botClock += BOT_TICK_MS / 1000;
  const now = sessionNow();
  const beat = session.wake?.beat;
  for (const player of session.players.values()) {
    const brain = player.bot;
    if (!brain) continue;
    if (session.stage === "input" && player.phase === "input" && !player.feedDone) {
      if (player.feedStartedAt === null) {
        if (brain.startAt !== null && now >= brain.startAt) {
          takeFeed(player, [], true);
          brain.nextAt = now + feedGap(brain);
        }
      } else if (now >= brain.nextAt) {
        takeFeed(player, feedStep(brain, now - player.feedStartedAt));
        brain.nextAt = now + feedGap(brain);
      }
    }
    if (session.stage === "open" && player.genome && now >= session.stageAt + OPEN_INTRO_MS) {
      io.to("screens").emit("steer", { ...steerAt(brain, botClock), playerId: player.id });
    }
    if (session.stage !== "grid" || !session.wake || !player.genome) continue;
    const since = now - session.wake.at;
    if ((beat === "look" && since >= brain.lookAfter) || beat === "escape" || beat === "go") {
      const { yaw, pitch } = lookAt(brain, botClock);
      takeLook(player, yaw, pitch);
    }
    if (beat === "go" && since >= brain.tapAfter && Math.random() < brain.tapRate * BOT_TICK_MS / 1000) takeEffort(player, 1);
  }
}, BOT_TICK_MS);

// Grid stage: the shared push leaks away, and the walls come down on their own at the deadline.
const TICK_MS = 250;
setInterval(() => {
  if (session.pausedAt !== null) return;
  const now = sessionNow();
  for (const player of session.players.values()) {
    if (!player.feedDone && player.feedStartedAt !== null && now >= player.feedStartedAt + FEED_MS + FEED_GRACE_MS) {
      finishFeed(player);
    }
  }
  if (session.stage === "input") {
    const everyone = [...session.players.values()];
    const active = everyone.filter(here);
    // The room waits only for those here who started their feed within START_WINDOW_MS of the call
    // (or for everyone here, if they all have started).
    const startBy = session.stageAt + CALL_MS + START_WINDOW_MS;
    const waited = active.filter((player) => player.feedStartedAt !== null && player.feedStartedAt <= startBy);
    const ready = (now >= startBy || (active.length > 0 && active.every((player) => player.feedStartedAt !== null)))
      && waited.every((player) => player.feedDone);
    // The moment the last of their bettas is an adult, everyone else grows up at once: a phone
    // that dropped out, one that started late or never did (from what they did by then, white if
    // nothing). So the room keeps one cycle: every betta is an adult before the pull back.
    const lastWaited = Math.max(0, ...waited.map((player) => player.revealAt ?? 0));
    if (ready && now >= lastWaited + GROW_MS) {
      for (const player of everyone) if (!player.feedDone) finishFeed(player, true);
    }
    // The pull back waits for every betta still growing, a dropped phone's included.
    const lastReveal = Math.max(0, ...everyone.filter((player) => player.feedDone).map((player) => player.revealAt ?? 0));
    if (ready && everyone.every((player) => player.feedDone) && now >= lastReveal + GROW_MS + REVEAL_HOLD_MS) setStage("born");
  }
  if (session.stage === "born" && session.deadline && sessionNow() >= session.deadline) {
    console.log("grid full: walls up");
    setStage("grid");
  }
  if (session.stage !== "grid") return;
  const wake = session.wake;
  if (wake && wake.beat !== "go") {
    const since = now - wake.at;
    const timed = WAKE_BEAT_MS[wake.beat];
    if (timed !== undefined ? since >= timed
      : wake.beat === "look" && since >= LOOK_MIN_MS && (wakePressure() >= LOOK_PRESSURE || since >= LOOK_MAX_MS)) nextBeat();
  }
  // Visitors who finish late, or whose cell went from under them, find a closed cell to help.
  for (const player of session.players.values()) {
    if (isFree(player) && cellAt(player.helping)?.broken !== false) {
      player.helping = nearestClosed(player.slot);
      scheduleBroadcast();
    }
  }
  if (session.deadline && sessionNow() >= session.deadline) {
    console.log("walls down: timeout");
    setStage("open");
  }
}, TICK_MS);

// Remove bettas whose phones have been gone for a while.
setInterval(() => {
  if (session.pausedAt !== null) return;
  const now = sessionNow();
  for (const [id, player] of session.players) {
    if (!here(player) && now - player.lastSeen > FADE_MS) {
      session.players.delete(id);
      session.departed.set(id, player);
      scheduleBroadcast();
    }
  }
}, 10_000);

httpServer.listen(PORT, "0.0.0.0", () => {
  const protocol = secure ? "https" : "http";
  console.log(`betta server on ${protocol}://localhost:${PORT}  room="${ROOM}"  admin=${ADMIN_KEY ? "key" : "open"}`);
  for (const address of lanAddresses()) console.log(`  lan: ${protocol}://${address}:${PORT}`);
  if (process.env.SOCKET_URL) console.log(`  tunnel: ${process.env.SOCKET_URL}`);
});
