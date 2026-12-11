// Shared between server/index.ts (Node, type stripping) and the Next.js pages.
// Only erasable TypeScript here: no enums, no namespaces, no parameter properties.

export const STAGES = ["lobby", "input", "born", "grid", "open"] as const;
export type Stage = (typeof STAGES)[number];

/**
 * Where one player is. Late joiners can complete their input independently.
 */
export type Phase = "waiting" | "input" | "caged" | "free" | "fading";

export type Genome = {
  hue: number; // 0–1 body colour, cool → warm
  saturation: number; // 0–1 how ornate (selectively bred)
  finLength: number; // 0–1 wanting to be seen
  boundary: number; // 0–1 personal space radius
  sociability: number; // 0–1 schooling tendency
  /** No feed to grow it from (joined or came back after the feed, having done none): drawn white, like the wake's placeholder. */
  blank?: true;
};

/** The betta of a visitor who did no feed: every axis in the middle, drawn white (`blank`). */
export const BLANK_GENOME: Genome = { hue: 0, saturation: 0, finLength: 0.65, boundary: 0.5, sociability: 0.5, blank: true };

/** What a post or notification is about. Each tag feeds one or two genome axes (lib/genome.ts). */
export type FeedTag = "brag" | "mood" | "friend" | "stranger" | "self";

export type ReactionKind = "heart" | "happy" | "mad" | "message" | "share" | "serious" | "sad";
export type Reaction = { roundId: string; playerId: string; kind: ReactionKind };

export type FeedEvent = {
  /** Stable across retries; newly generated for every observation or gesture. */
  id?: string;
  /** Only a deliberate gesture produces a projection reaction. */
  intent?: boolean;
  /**
   * dwell   a post was on screen (ms)        tap      a banner was opened
   * ignore  a banner timed out or was swiped like     ♡ on a post or card
   * accept / decline  a stranger's request    reply    answered a friend
   * close   closed a card without reacting    post     pressed "+ Post"
   * scroll  a post came into view for the first time (the card counts them)
   */
  kind: "dwell" | "tap" | "ignore" | "like" | "accept" | "decline" | "reply" | "close" | "post" | "share" | "scroll";
  tag: FeedTag;
  /** ms since the feed started. */
  t: number;
  /** ms spent, for dwell. */
  ms?: number;
  /** 0–1 hue of the post, for dwell on mood posts. */
  hue?: number;
};

/**
 * What a visitor did, counted for their betta card (lib/stats.ts). The feed's
 * counts are fixed when it ends; taps, meetings and the break order keep counting.
 */
export type BettaStats = {
  likes: number;
  /** × on banners and Close on cards, pressed. */
  dismissed: number;
  /** Posts that came into view. */
  scrolled: number;
  opened: number;
  replied: number;
  posted: number;
  /** Someone else's post shared (the feed's ➤). */
  shared: number;
  friendAnswered: number;
  friendIgnored: number;
  strangerKeptOut: number;
  strangerLetIn: number;
  selfLooked: number;
  bragAttention: number;
  /** Taps on glass in the grid, own or helped. */
  taps: number;
  /** Times it met another betta in the open tank (drifted close or bumped). */
  met: number;
  /** Which cell this was to break (1 = first), or null if the walls came down first. */
  breakRank: number | null;
  /** Visitor cells in the grid, for "3rd of 8". */
  cells: number;
};

export type PlayerView = {
  id: string;
  connected: boolean;
  phase: Phase;
  /** Finished the 45s feed. */
  done: boolean;
  /** Server epoch at the first accepted OK/start; retained on reconnect. */
  feedStartedAt: number | null;
  genome: Genome | null;
  /** The server completed creation and put the adult into the shared tank. */
  released: boolean;
  /** Reserved before OK in input/born; stable through reconnect. Null = late grid/open arrival. */
  slot: number | null;
  /** Open stage: epoch ms when this visitor's time with the joystick ends and their betta card appears. */
  openUntil: number | null;
  /** Grid stage: taps on this player's cell, from them and from anyone helping. */
  effort: number;
  /** Grid stage: this player's cell is broken and their betta is out. */
  broken: boolean;
  /** Grid stage, once out (or without a cell): the slot whose glass their taps go to. */
  helping: number | null;
  /** Grid stage: looking around cracked this player's glass on its own (STIR_TAPS of effort). */
  stirred: boolean;
  /**
   * Server epoch ms this visitor's grown betta shows, on the projection and on
   * their phone at once: their feed ended CAUGHT_MS + DARK_MS before. Null until it ends.
   */
  revealAt: number | null;
  /** For the betta card; null until the feed ends. */
  stats: BettaStats | null;
};

/**
 * A visitor's feed ends: their phone says "you're all caught up!" (CAUGHT_MS),
 * goes black (DARK_MS), then their betta grows in its cell on the projection
 * and shows on the phone at the same moment (`revealAt`), both in their neon
 * colour for REVEAL_GLOW_MS. The room moves on to `born` REVEAL_HOLD_MS after the last reveal.
 */
export const CAUGHT_MS = 5000;
/**
 * From `revealAt`, the visitor's icons (the reactions their feed gave) circle
 * the fry, faster and closer, for GROW_MS; then they sink into it, it turns
 * into the adult and its cube glows, on the phone and the projection at once.
 */
export const GROW_MS = 8000;
export const DARK_MS = 4000;
export const REVEAL_GLOW_MS = 12_000;
export const REVEAL_HOLD_MS = 13_000;

/**
 * Input stage: the projection dives in, the cages appear one by one with their
 * fry, and the grid holds; the phones stay black for CALL_MS, then each rings
 * like a notification and asks for a name.
 */
export const CALL_MS = 20_000;

/**
 * How each phone leaves the feed for the water once it is all caught up, chosen
 * for the whole room from the projection's setup panel (two to compare):
 *   flip  the app tips over backwards on its bottom edge and the water is behind it
 *   cube  the "caught up" box opens out into a wireframe cube, one cell of the
 *         grid, and the phone moves into it as the feed gives way to the water
 */
export type FeedExit = "flip" | "cube";
export const FEED_EXITS: readonly FeedExit[] = ["flip", "cube"];

export type SessionState = {
  roundId: string;
  /** Snapshot epoch for phone clock-offset estimation. */
  serverNow: number;
  room: string;
  stage: Stage;
  players: PlayerView[];
  effort: { total: number; threshold: number };
  /** Epoch ms the current stage began. */
  stageAt: number;
  /** Epoch ms when the current timed stage auto-advances, or null. */
  deadline: number | null;
  /** Born stage: epoch ms when placeholder bettas started filling the empty cells, or null. */
  fillAt: number | null;
  /** Player count the grid layout is built for: createGridLayout(gridSize). */
  gridSize: number;
  /** Grid stage: the wake-up before the glass can be tapped (WAKE_BEATS), null in every other stage. */
  wake: Wake | null;
  /** The room's way out of the feed (setup panel), kept across rounds. */
  feedExit: FeedExit;
};

/**
 * The start of the grid stage, before anyone can tap. The only words in the
 * work, all lowercase: most on the phones, one question on the projection.
 * (The phone's "you're all caught up!" comes earlier, as each feed ends.)
 *
 *   enter   phone: its own cell from outside, then the camera swims in through
 *           the glass and turns to face the room
 *   look    phone: "look around." Looking around shakes the cell on the
 *           projection, and enough of it cracks the glass by itself
 *   escape  a grey placeholder cracks its glass and breaks out by itself
 *           (ESCAPE_BREAK_MS), on the projection and on the phones that see it
 *   go      the moment it is out: the projection types "why not break it?",
 *           the phones show only the tap, and it swims on to a visitor's glass
 *
 * Taps count from `go`, and the GRID_MS deadline starts there.
 */
export const WAKE_BEATS = ["enter", "look", "escape", "go"] as const;
export type WakeBeat = (typeof WAKE_BEATS)[number];
export type Wake = {
  beat: WakeBeat;
  /** Server epoch ms the beat started. */
  at: number;
  /** look/escape: share of the seated, connected visitors whose glass has cracked on its own (0–1). */
  pressure: number;
};
export const WAKE_TEXT = {
  caught: "you\u2019re all caught up!",
  name: "what is your name?",
  surf: "surf through the app!",
  diving: "diving\u2026",
  look: "look around.",
  question: "why not break it?",
} as const;
/**
 * The placeholder's breakout, ms into the `escape` beat: its glass cracks line by
 * line (app/screen/scenes/wake.ts ESCAPE_CRACKS_MS), then gives way here, and that is `go`.
 */
export const ESCAPE_BREAK_MS = 10_800;
/** How long each timed beat lasts. `look` ends on the room (below); `go` lasts until the walls are down. */
export const WAKE_BEAT_MS: Partial<Record<WakeBeat, number>> = {
  enter: 10_000,
  escape: ESCAPE_BREAK_MS,
};
/** `look` ends once LOOK_MIN_MS has passed and LOOK_PRESSURE of the room has cracked its glass; LOOK_MAX_MS only so a still room can't stall the show. */
export const LOOK_MIN_MS = 16_000;
export const LOOK_MAX_MS = 90_000;
export const LOOK_PRESSURE = 0.5;
/** Degrees of looking around (yaw and pitch, summed) before a visitor's glass cracks, once they face it again. */
export const LOOK_CRACK_DEG = 240;
/** From `go`, every this many degrees of looking around (turning or dragging) pushes the visitor's own glass like one tap. */
export const LOOK_PUSH_DEG = 60;
/** The projection types its line one letter at a time. */
export const WAKE_TYPE_DELAY_MS = 1200;
export const WAKE_CHAR_MS = 190;
/** When a line has been typed out, from its beat's start. */
export const wakeTypedAfter = (text: string) => WAKE_TYPE_DELAY_MS + text.length * WAKE_CHAR_MS;

export type Hello =
  | { role: "phone"; room: string; playerId: string }
  | { role: "screen"; room: string; adminKey?: string };

export type AdminCommand =
  | { cmd: "next" }
  | { cmd: "goto"; stage: Stage }
  | { cmd: "reset" }
  /** Drop every player whose phone is disconnected, right now. */
  | { cmd: "prune" }
  /** The room's way out of the feed (FeedExit). */
  | { cmd: "feedExit"; value: FeedExit };

export type Steer = { x: number; y: number };

export type FeedBatch = { roundId: string; events: FeedEvent[]; start?: boolean; done?: boolean };

export type ClientToServer = {
  hello: (hello: Hello) => void;
  admin: (command: AdminCommand) => void;
  /** Start is idempotent; done is accepted only once the server's 45s has elapsed. */
  feed: (batch: FeedBatch) => void;
  effort: (effort: { amount: number }) => void;
  /** Grid stage, once out: tap this cell's glass instead (must be a cell still closed). */
  help: (help: { slot: number }) => void;
  /** Born stage: send my betta from the phone to the screen. */
  release: () => void;
  steer: (steer: Steer) => void;
  /** Admin projection, open stage: two bettas met (encounters.ts bump or near). */
  met: (pair: { a: string; b: string }) => void;
  /** Grid stage, inside the cell: where the phone looks (useDeviceLook degrees), ~10Hz while it moves. */
  look: (look: Look) => void;
};

export type Look = { yaw: number; pitch: number };

export type ServerToClient = {
  state: (state: SessionState) => void;
  reaction: (reaction: Reaction) => void;
  steer: (steer: Steer & { playerId: string }) => void;
  look: (look: Look & { playerId: string }) => void;
  /** Open stage, to both phones: my betta just met another (the projection saw it). */
  met: (meeting: { with: string }) => void;
  rejected: (reason: { reason: string }) => void;
};

export const FEED_MS = 60_000;

/**
 * Grid stage: each cell breaks on its own at TAPS_PER_PLAYER taps (its owner's
 * and its helpers'); the tank opens when the last one breaks, or after GRID_MS.
 */
export const GRID_MS = 60_000;
export const TAPS_PER_PLAYER = 30;
/** A glass that cracked from looking around starts with this much effort (one crack line). */
export const STIR_TAPS = TAPS_PER_PLAYER / 6;
export const DEFAULT_ROOM = "betta";

/**
 * Born stage: once every visitor's betta is grown, the camera pulls back while
 * placeholder bettas fill every other cell over FILL_MS; the full grid holds
 * for FILL_HOLD_MS, then the camera comes back in for the walls.
 */
export const FILL_MS = 24_000;
export const FILL_HOLD_MS = 12_000;
/** A betta with a genome that hasn't been released after this long is released for the visitor. */
export const RELEASE_TIMEOUT_MS = 30_000;
/** Open stage: each visitor steers for this long, then gets their betta card. */
export const OPEN_MS = 90_000;
