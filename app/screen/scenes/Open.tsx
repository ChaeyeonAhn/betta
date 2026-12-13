"use client";

// Open stage: the walls are down and every betta shares one tank.
// The screen owns this simulation (the server only relays steering):
//   steer        the visitor's joystick, the strongest force while held
//   wander       a slow drift so idle fish keep moving
//   boundary     personal space radius; others inside it get pushed away
//   sociability  pull towards (and matching speed with) fish with a similar genome
//   walls        up to MARGIN px from the frame's edges as projected (deeper fish
//                may go further out in the tank); a soft push near them while
//                wandering, a thin one while steered, so a visitor reaches the edge
// No fighting: relations show only as drifting together or keeping distance.
// Meetings (encounters.ts): any two that meet (drift close or collide) leave
// a vivid patch of colour on each other at once; the longer two swim
// together, the more and larger the patches.
// Two that collide are also knocked apart. Each meeting also sends up their
// SNS icons in bubbles (meetBubbles.ts): one growing bubble shared by two alike
// bettas swimming together, a small one each for two unlike ones.
// The intro (OPEN_INTRO_MS, from this tank's first frame): before anyone
// steers, every betta swims in to gather round the last one to break out (the
// middle, if the walls came down on time), then they spread out from there;
// steering and meetings count only after it.
// Once a visitor's phone turns into the betta card, their betta swims their
// own steering again, easing in (steerReplay.ts), so the tank stays alive
// while the room looks at its cards.
// Positions live in refs shared by the WebGL tank and the screen-space tags.

import { useEffect, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, MathUtils } from "three";
import { BettaShape } from "@/app/_components/BettaShape";
import type { BettaSocket } from "@/hooks/useBetta";
import { genomeDistance } from "@/lib/genome";
import { OPEN_INTRO_MS, type Genome, type PlayerView, type ReactionKind, type Steer } from "@/lib/protocol";
import { BettaCanvas, BettaVisual, stagePoint } from "./BettaCanvas";
import { BettaModel, type BettaMark } from "./BettaModel";
import { MAX_MARKS } from "./bettaMaterial";
import { createEncounters } from "./encounters";
import { createMeetBubbles } from "./meetBubbles";
import { createSteerReplay } from "./steerReplay";
import { growIcons } from "./wake";
import {
  createGridLayout, GRID_CAMERA_DISTANCE, GRID_FISH, projectedFishCenter, STAGE_H, STAGE_W, type GridHandoff,
} from "./gridLayout";
import styles from "./Open.module.css";
import { swimmingPitch } from "./swimmingPitch";
import { advanceWater, advanceWakes, createWaterCurrent, projectTankPoint, TANK_CAMERA_DISTANCE, TANK_DEPTH, waterAt, type WaterCurrent } from "./waterCurrent";
import { CurrentTraces } from "./CurrentTraces";
import { MeetThreads, type Thread } from "./MeetThreads";
import { WaterTank } from "./WaterTank";

const FISH = 150; // BettaShape width in the tank
const FISH_H = FISH * 0.7;
/** The 3D betta's length at depth 0. */
const MODEL = FISH * 0.58;
/** Without WebGL nothing reports ready; start the swimming anyway. */
const READY_FALLBACK_MS = 2500;
const MAX_SPEED = 280;
/** How close (projected px) the fish's body comes to the frame's edge. */
const MARGIN = 16;
/** The soft wall's reach (projected px) inside that limit: wandering, and steered. */
const EDGE = 80;
const STEERED_EDGE = 14;
const SIMILAR = 0.7; // genomeDistance below this = "like me"
/** A collision throws both fish apart this fast (px/s); it dies away at KNOCK_DECAY per second. */
const KNOCK = 420;
const KNOCK_DECAY = 3.2;
/** Swimming together: another patch of the partner's colour every this many seconds, */
const SPREAD_S = 3.5;
/** while each of that partner's patches grows this much per second, up to MARK_MAX_SIZE (1 = a fleck). */
const MARK_GROW = 0.09;
const MARK_MAX_SIZE = 2.3;
/** The patch any meeting leaves, at once. */
const MEET_SIZE = 1.45;
const STEER_STALE_MS = 800;
/** The intro: gathering for GATHER_S, then spreading out for the rest of OPEN_INTRO_MS. */
const GATHER_S = 3;
const INTRO_S = OPEN_INTRO_MS / 1000;
/** Measured on the projection (px, px/s), so near and deep fish move alike: */
/** they gather this far round the meeting point (personal space spacing them there), */
const GATHER_RING = 90;
/** swimming in no faster than this, */
const GATHER_SPEED = 700;
/** then leave it this fast at first, slowing to a drift by the intro's end. */
const SPREAD_SPEED = 460;
/** The meeting point stays this far inside the frame (share of its width and height), so a corner cell's cluster isn't squashed. */
const GATHER_INSET_X = 0.28;
const GATHER_INSET_Y = 0.32;
/** Depth they gather at when no one is the centre (the walls came down on time). */
const GATHER_DEPTH = 320;
/** Speed limit (sim px/s) in the intro: a deep fish moves far in sim px to cross the screen. */
const INTRO_MAX_SPEED = 2400;

type Fish = {
  x: number; y: number; depth: number; preferredDepth: number;
  vx: number; vy: number; screenVx: number; screenVy: number;
  wander: number; dir: 1 | -1; genome: Genome;
  /** Knock-back from a collision, on top of swimming: shoves the body without turning it. */
  kx: number; ky: number;
  /** Colour patches from the bettas it swam with. */
  marks: (BettaMark & { from: string })[];
  /** Seconds spent swimming with each other betta, by id. */
  bonds: Map<string, number>;
};

/**
 * `handoff`: where the grid last showed each betta; they start there and hold
 * still until this tank has drawn its first frame (`onReady`), so the grid can
 * fade over them without a jump.
 */
export function Open({ players, gridSize, socket, handoff, onReady }: {
  players: PlayerView[];
  gridSize: number;
  socket: RefObject<BettaSocket | null>;
  handoff?: GridHandoff;
  onReady?: () => void;
}) {
  const bettas = players.filter((p) => p.genome);
  // The intro's centre: the last cell broken, once every cell broke (else the middle of the tank).
  const lastOut = useRef<string | null>(null);
  lastOut.current = lastBroken(bettas);
  // Re-renders as each phone turns into its card (for the replay below). No hint icon in the open tank.
  useSteering(bettas);
  const [opening] = useState(() => createGridLayout(gridSize));
  const fish = useRef(new Map<string, Fish>());
  const els = useRef(new Map<string, HTMLDivElement>());
  const flips = useRef(new Map<string, HTMLDivElement>());
  const steers = useRef(new Map<string, Steer & { at: number }>());
  const [replay] = useState(createSteerReplay);
  // A phone that has turned into its card (openUntil passed; useSteering re-renders then): its betta replays its steering.
  useEffect(() => {
    const now = Date.now();
    for (const p of bettas) if (p.openUntil !== null && p.openUntil <= now) replay.start(p.id, performance.now());
  });
  const bubbleLayer = useRef<HTMLDivElement>(null);
  // Each betta's own icons (what its visitor did in the feed), for its bubbles.
  const icons = useRef(new Map<string, ReactionKind[]>());
  // Alike bettas that have met, for the threads of light between them (showing whenever the two are close again).
  const threads = useRef(new Map<string, Thread>());
  icons.current = new Map(bettas.map((p) => [p.id, growIcons(p.stats)]));
  const current = useRef<WaterCurrent>(createWaterCurrent());
  const ready = useRef(false);
  const readyCallback = useRef(onReady);
  readyCallback.current = onReady;
  const markReady = useRef(() => {
    if (ready.current) return;
    ready.current = true;
    readyCallback.current?.();
  }).current;
  useEffect(() => {
    const timer = setTimeout(markReady, READY_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [markReady]);

  // Keep the sim in step with who has a betta. The ones from the grid start
  // exactly where the grid last showed them (in their cell, or at the glass
  // they were helping), at the depth that keeps their size, and swim on from
  // there as the grid fades (Screen.tsx); late fish enter from an edge.
  const firstFrame = fish.current.size === 0;
  bettas.forEach((p) => {
    if (fish.current.has(p.id)) return;
    const { slots, side } = opening;
    const start = p.slot === null ? undefined : slots[p.slot];
    // Out of its cell on the grid: wherever it had swum to. Otherwise the grid still showed it in its cell.
    const inCell = side * GRID_FISH * GRID_CAMERA_DISTANCE / (GRID_CAMERA_DISTANCE + side / 2);
    const seen = !firstFrame ? undefined
      : handoff?.get(p.id) ?? (start ? { ...projectedFishCenter(start, side), size: inCell } : undefined);
    const preferredDepth = 130 + Math.random() * 520;
    let c = { x: Math.random() < 0.5 ? -FISH : STAGE_W + FISH, y: STAGE_H * (0.2 + Math.random() * 0.6) };
    let depth = preferredDepth;
    if (seen) {
      depth = MathUtils.clamp(TANK_CAMERA_DISTANCE * (MODEL / seen.size - 1), 0, TANK_DEPTH - 60);
      const scale = TANK_CAMERA_DISTANCE / (TANK_CAMERA_DISTANCE + depth);
      c = { x: STAGE_W / 2 + (seen.x - STAGE_W / 2) / scale, y: STAGE_H / 2 + (seen.y - STAGE_H / 2) / scale };
    }
    const away = Math.atan2(c.y - STAGE_H / 2, c.x - STAGE_W / 2) + (Math.random() - 0.5) * 0.8;
    const speed = seen ? 40 + Math.random() * 50 : 160;
    const vx = seen ? Math.cos(away) * speed : (c.x < 0 ? 1 : -1) * speed;
    const vy = seen ? Math.sin(away) * speed : 0;
    fish.current.set(p.id, {
      x: c.x, y: c.y, depth, preferredDepth,
      vx, vy, screenVx: vx, screenVy: vy, wander: Math.random() * Math.PI * 2,
      dir: vx < 0 ? -1 : 1, genome: p.genome!, kx: 0, ky: 0, marks: [], bonds: new Map(),
    });
  });
  for (const id of fish.current.keys()) {
    if (bettas.some((p) => p.id === id)) continue;
    fish.current.delete(id);
    replay.forget(id);
  }

  // Tilt steering relayed by the server.
  useEffect(() => {
    const s = socket.current;
    if (!s) return;
    const onSteer = ({ playerId, x, y }: Steer & { playerId: string }) => {
      const at = performance.now();
      steers.current.set(playerId, { x, y, at });
      replay.record(playerId, x, y, at);
    };
    s.on("steer", onSteer);
    return () => {
      s.off("steer", onSteer);
    };
  }, [socket, replay]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    // Made on the tank's first frame: meetings count from the intro's end.
    let encounters: ReturnType<typeof createEncounters> | null = null;
    // The intro: when it began (the first frame drawn), and on whom it gathers.
    let introFrom: number | null = null;
    let centreId: string | null = null;
    /** Where they meet, on the projection: the last one out, moved in from the frame's edges. */
    let meetAt = { x: STAGE_W / 2, y: STAGE_H / 2 };
    const layer = bubbleLayer.current;
    const bubbles = layer ? createMeetBubbles(layer, (id) => icons.current.get(id) ?? growIcons(null)) : null;
    // Where each betta was drawn last frame (projected px), for the bubbles.
    const seen = new Map<string, { x: number; y: number; scale: number }>();
    let fishCount = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      // Hold everyone where the grid left them until this tank is on screen.
      if (!ready.current) {
        raf = requestAnimationFrame(tick);
        return;
      }
      if (introFrom === null || !encounters) {
        introFrom = now;
        centreId = lastOut.current;
        encounters = createEncounters(now, OPEN_INTRO_MS);
        const first = centreId ? fish.current.get(centreId) : undefined;
        const p = first ? projectTankPoint(first.x, first.y, first.depth) : meetAt;
        meetAt = {
          x: MathUtils.clamp(p.x, STAGE_W * GATHER_INSET_X, STAGE_W * (1 - GATHER_INSET_X)),
          y: MathUtils.clamp(p.y, STAGE_H * GATHER_INSET_Y, STAGE_H * (1 - GATHER_INSET_Y)),
        };
      }
      const introT = (now - introFrom) / 1000;
      const intro = introT < INTRO_S;
      const centreFish = centreId ? fish.current.get(centreId) : undefined;
      const all = [...fish.current.entries()];
      if (all.length < fishCount) encounters.prune(fish.current);
      fishCount = all.length;
      advanceWater(current.current, fish.current.values(), dt);
      advanceWakes(current.current, all, dt);
      for (const [id, f] of all) {
        let ax = 0;
        let ay = 0;
        const g = f.genome;

        // No steering in the intro: the tank moves them (gather, then spread).
        const s = intro ? undefined : steers.current.get(id);
        const live = !!s && now - s.at < STEER_STALE_MS && Math.hypot(s.x, s.y) > 0.08;
        // After the card: the visitor's own steering again, its hold easing in (k), wandering under it.
        const r = live || intro ? null : replay.at(id, now);
        const k = r && Math.hypot(r.x, r.y) > 0.08 ? r.strength : 0;
        const steer = live ? s : k > 0 ? r! : null;
        const hold = live ? 1 : k;
        if (steer) {
          ax += (steer.x * MAX_SPEED - f.vx) * 3 * hold;
          ay += (steer.y * MAX_SPEED - f.vy) * 3 * hold;
        }
        if (intro) {
          // On the projection: where it is, and how sim px/s turn into screen px/s here.
          const at = projectTankPoint(f.x, f.y, f.depth);
          const dx = meetAt.x - at.x;
          const dy = meetAt.y - at.y;
          const dist = Math.hypot(dx, dy) || 1;
          let want = 0;
          let ux = dx / dist;
          let uy = dy / dist;
          if (introT < GATHER_S) {
            // Swim in, slowing at the ring; the last one out leads them, to the point itself.
            const ring = f === centreFish ? 0 : GATHER_RING;
            want = Math.min(GATHER_SPEED, Math.max(0, dist - ring) * 1.5);
          } else {
            // Spread out from it, fast at first; the one in the middle goes its own way.
            want = SPREAD_SPEED * (1 - (introT - GATHER_S) / (INTRO_S - GATHER_S));
            if (dist < 8) { ux = Math.cos(f.wander); uy = Math.sin(f.wander); }
            else { ux = -ux; uy = -uy; }
          }
          ax += ((ux * want) / at.scale - f.vx) * 3;
          ay += ((uy * want) / at.scale - f.vy) * 3;
        } else if (hold < 1) {
          f.wander += (Math.random() - 0.5) * dt * 3.0;
          ax += Math.cos(f.wander) * 40 * (1 - hold);
          ay += Math.sin(f.wander) * 18 * (1 - hold);
        }
        const steering = hold > 0.5;

        const personal = 70 + g.boundary * 160;
        for (const [otherId, o] of all) {
          if (otherId === id) continue;
          const dx = o.x - f.x;
          const dy = o.y - f.y;
          const d = Math.hypot(dx, dy, (o.depth - f.depth) * 0.65) || 1;
          const met = id < otherId ? encounters.pair(now, dt, id, f, otherId, o, d) : null;
          if (met === "bump" || met === "near") {
            meet(f, otherId, o.genome, now);
            meet(o, id, g, now);
            // Counted for both betta cards (the server takes it from the admin projection only).
            socket.current?.emit("met", { a: id, b: otherId });
            const alike = genomeDistance(g, o.genome) < SIMILAR;
            const sa = seen.get(id);
            const sb = seen.get(otherId);
            if (sa && sb) bubbles?.meet(now, id, sa, otherId, sb, alike);
            if (alike) {
              const key = `${id}|${otherId}`;
              const thread = threads.current.get(key);
              if (thread) thread.met = now;
              else threads.current.set(key, { a: id, b: otherId, born: now, met: now });
            }
          }
          if (met === "bump") {
            const flat = Math.hypot(dx, dy) || 1;
            f.kx -= (dx / flat) * KNOCK;
            f.ky -= (dy / flat) * KNOCK;
            o.kx += (dx / flat) * KNOCK;
            o.ky += (dy / flat) * KNOCK;
          } else if (met === "together") {
            takeOn(f, otherId, o.genome, dt, now);
            takeOn(o, id, g, dt, now);
            bubbles?.together(now, dt, id, otherId);
          }
          if (d < personal) {
            const push = (1 - d / personal) * 420 * (0.5 + g.boundary);
            ax -= (dx / d) * push;
            ay -= (dy / d) * push;
          }
          const dist = genomeDistance(g, o.genome);
          // Alike ones drift together, but not in the intro: the tank moves them then.
          if (!intro && dist < SIMILAR && d < 480) {
            const like = (1 - dist / SIMILAR) * g.sociability;
            ax += (dx / d) * like * 90 + (o.vx - f.vx) * like * 0.6;
            ay += (dy / d) * like * 90 + (o.vy - f.vy) * like * 0.6;
          }
        }

        const wall = tankLimits(f.depth);
        const reach = (steering ? STEERED_EDGE : EDGE) / wall.scale;
        const reachY = steering ? reach : reach * 0.7;
        if (f.x < wall.x0 + reach) ax += (wall.x0 + reach - f.x) * 6;
        if (f.x > wall.x1 - reach) ax -= (f.x - (wall.x1 - reach)) * 6;
        if (f.y < wall.y0 + reachY) ay += (wall.y0 + reachY - f.y) * 6;
        if (f.y > wall.y1 - reachY) ay -= (f.y - (wall.y1 - reachY)) * 6;

        f.vx = (f.vx + ax * dt) * (1 - 0.8 * dt);
        f.vy = (f.vy + ay * dt) * (1 - 0.8 * dt);
        const speed = Math.hypot(f.vx, f.vy);
        const limit0 = intro ? INTRO_MAX_SPEED : MAX_SPEED;
        if (speed > limit0) {
          f.vx *= limit0 / speed;
          f.vy *= limit0 / speed;
        }
        const before = projectTankPoint(f.x, f.y, f.depth);
        const water = waterAt(current.current, f.x, f.y, f.depth, id);
        // Gathering, they come to the centre's depth too, so the cluster reads as one.
        const gathering = intro && introT < GATHER_S;
        const toDepth = gathering ? (centreFish?.depth ?? GATHER_DEPTH) : f.preferredDepth;
        f.depth = MathUtils.clamp(f.depth + ((toDepth - f.depth) * (gathering ? 1.2 : 0.28) + water.depth) * dt, 0, TANK_DEPTH - 60);
        const limit = tankLimits(f.depth);
        f.x = MathUtils.clamp(f.x + (f.vx + water.x) * dt, limit.x0, limit.x1);
        f.y = MathUtils.clamp(f.y + (f.vy + water.y) * dt, limit.y0, limit.y1);
        // Heading and pitch follow the swimming only; a knock-back then moves the body.
        const swum = projectTankPoint(f.x, f.y, f.depth);
        f.screenVx = (swum.x - before.x) / dt;
        f.screenVy = (swum.y - before.y) / dt;
        if (f.kx !== 0 || f.ky !== 0) {
          f.x = MathUtils.clamp(f.x + f.kx * dt, limit.x0, limit.x1);
          f.y = MathUtils.clamp(f.y + f.ky * dt, limit.y0, limit.y1);
          const fade = Math.exp(-KNOCK_DECAY * dt);
          f.kx = Math.abs(f.kx) < 1 ? 0 : f.kx * fade;
          f.ky = Math.abs(f.ky) < 1 ? 0 : f.ky * fade;
        }
        const projected = f.kx === 0 && f.ky === 0 ? swum : projectTankPoint(f.x, f.y, f.depth);
        seen.set(id, projected);
        if (f.screenVx < -8) f.dir = -1;
        else if (f.screenVx > 8) f.dir = 1;

        const el = els.current.get(id);
        if (el) el.style.transform = `translate(${projected.x - FISH / 2}px, ${projected.y - FISH_H / 2}px) scale(${projected.scale})`;
        const flip = flips.current.get(id);
        if (flip) flip.style.transform = `scaleX(${f.dir}) rotate(${-f.dir * swimmingPitch(f.screenVx, f.screenVy)}rad)`;
      }
      for (const id of seen.keys()) if (!fish.current.has(id)) seen.delete(id);
      bubbles?.frame(now, dt, (id) => seen.get(id));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      bubbles?.clear();
    };
  }, [replay]);

  return (
    <section className={styles.root}>
      <BettaVisual fallback={null}>
        <BettaCanvas distance={TANK_CAMERA_DISTANCE} scenery={<WaterTank current={current} />}>
          <CurrentTraces current={current} sources={fish} />
          <MeetThreads fish={fish} threads={threads} />
          <FirstFrames onDrawn={markReady} />
          {bettas.map((p) => <OpenBetta key={p.id} id={p.id} genome={p.genome!} fish={fish} />)}
        </BettaCanvas>
      </BettaVisual>
      {bettas.map((p) => (
        <div
          key={p.id}
          className={styles.fish}
          style={{ width: FISH }}
          ref={(el) => {
            if (el) els.current.set(p.id, el);
            else els.current.delete(p.id);
          }}
        >
          <div
            className={styles.flip}
            ref={(el) => {
              if (el) flips.current.set(p.id, el);
              else flips.current.delete(p.id);
            }}
          >
            <BettaShape genome={p.genome!} size={FISH} />
          </div>
        </div>
      ))}

      <div ref={bubbleLayer} className={styles.bubbles} />

    </section>
  );
}

/**
 * Where a fish at `depth` may be, in tank coordinates, so that its body (as
 * projected) stays MARGIN px inside the frame: the deeper, the smaller it is
 * drawn and the further out in the tank that is.
 */
/** The last visitor to break out, once every seated visitor has; null if the walls came down on time. */
function lastBroken(bettas: PlayerView[]) {
  const seated = bettas.filter((p) => p.slot !== null);
  if (!seated.length || seated.some((p) => !p.broken || p.stats?.breakRank == null)) return null;
  return seated.reduce((a, b) => ((b.stats!.breakRank ?? 0) > (a.stats!.breakRank ?? 0) ? b : a)).id;
}

function tankLimits(depth: number) {
  const { scale } = projectTankPoint(0, 0, depth);
  const halfW = STAGE_W / 2 - (MARGIN + MODEL * scale * 0.5);
  const halfH = STAGE_H / 2 - (MARGIN + MODEL * scale * 0.3);
  return {
    scale,
    x0: STAGE_W / 2 - halfW / scale, x1: STAGE_W / 2 + halfW / scale,
    y0: STAGE_H / 2 - halfH / scale, y1: STAGE_H / 2 + halfH / scale,
  };
}

/** Leave a patch of `genome`'s colour on `fish`, vivid whatever the partner's own saturation; a full fish loses its oldest. */
function addMark(fish: Fish, partner: string, genome: Genome, size: number, now: number) {
  if (fish.marks.length >= MAX_MARKS) fish.marks.shift();
  fish.marks.push({
    from: partner, hue: genome.hue, saturation: Math.max(0.9, genome.saturation),
    u: 0.26 + Math.random() * 0.46, v: (Math.random() - 0.5) * 0.18, size, at: now,
  });
}

/** Any meeting, however brief: each takes a patch of the other's colour at once. */
function meet(fish: Fish, partner: string, genome: Genome, now: number) {
  addMark(fish, partner, genome, MEET_SIZE, now);
}

/**
 * One frame of swimming with `partner`: every SPREAD_S together adds another
 * patch of its colour, and all of its patches keep growing. Patches stay when
 * they part; meeting again picks up where they left off.
 */
function takeOn(fish: Fish, partner: string, genome: Genome, dt: number, now: number) {
  const before = fish.bonds.get(partner) ?? 0;
  const after = before + dt;
  fish.bonds.set(partner, after);
  if (Math.floor(after / SPREAD_S) > Math.floor(before / SPREAD_S)) addMark(fish, partner, genome, 1, now);
  for (const mark of fish.marks) {
    if (mark.from === partner) mark.size = Math.min(MARK_MAX_SIZE, mark.size + MARK_GROW * dt);
  }
}

function OpenBetta({ id, genome, fish }: { id: string; genome: Genome; fish: RefObject<Map<string, Fish>> }) {
  const model = useRef<Group>(null);
  const initialYaw = useRef(fish.current.get(id)?.dir === -1 ? Math.PI : 0);
  useFrame((_, delta) => {
    const state = fish.current.get(id);
    const group = model.current;
    if (!state || !group) return;
    group.position.set(...stagePoint(state.x, state.y));
    group.position.z = -state.depth;
    const facing = state.dir === 1 ? 0 : Math.PI;
    group.rotation.y = MathUtils.damp(group.rotation.y, facing, 8, delta);
    // In XYZ Euler order, the Y turn does not reverse the pitch's Y component.
    group.rotation.z = swimmingPitch(state.screenVx, state.screenVy);
  });

  return (
    <group ref={model} rotation-y={initialYaw.current}>
      <BettaModel genome={genome} seed={id} size={MODEL} followHeading marks={() => fish.current.get(id)?.marks} />
    </group>
  );
}

/** Calls `onDrawn` once the tank has drawn a couple of frames with its bettas loaded (it sits in their Suspense). */
function FirstFrames({ onDrawn }: { onDrawn: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onDrawn();
  });
  return null;
}

/**
 * True while any visitor still has the console: their phone turns into the
 * betta card at `openUntil`. A phone that drops off for a moment (screen lock,
 * Safari in the background) still counts until its time is up, so the hint
 * doesn't vanish while people are steering. Re-renders when the next one is due.
 */
function useSteering(bettas: PlayerView[]) {
  const [now, setNow] = useState(() => Date.now());
  const due = bettas.map((p) => p.openUntil);
  const steering = due.some((at) => at === null || at > now);
  const next = Math.min(...due.filter((at): at is number => at !== null && at > now));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setNow(Date.now()), next - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [next]);
  return steering;
}
