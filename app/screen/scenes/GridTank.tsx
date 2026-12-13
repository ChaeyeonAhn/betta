"use client";

// The partitioned tank in 3D, from creation until the walls come down.
//
//   Lattice       every cage, empty or not, in one LineSegments draw. The cages
//                 beyond the resting frame fade in as the camera pulls back.
//   Visitors      their cell's highlighted edges and their betta: a grey fry
//                 that grows into its adult when their feed ends.
//   Placeholders  once everyone is grown (born), grey bettas fill every other
//                 cell over FILL_MS: the cells in view first, then each cube as
//                 the pulling-back camera brings it into frame. Hundreds of
//                 them, so their fish are two instanced draws and each carries
//                 a delay; the fades run on the GPU.
//   Grid stage    each cell breaks on its own. Its betta swims out to the glass
//                 of the cell its visitor is helping and waits there.
//   Reveal        a visitor's cell glows in their neon colour as their betta shows (`glow`).
//   Wake          before the glass takes taps: a phone swims into its cell (`pov.enterAt`), a cell
//                 shakes as its visitor looks around (`looks`), the whole view
//                 trembles with the room's pressure (`shake`), and one
//                 placeholder cracks and breaks out by itself (`escapeFrom`),
//                 a grey fish that swims to the nearest visitor's glass. The
//                 projection and the phones all draw that breakout.

import { bellIndex, chime } from "@/app/_components/chimes";
import { PaintedWater } from "@/app/_components/PaintedWater";
import { Line } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  type Group,
  type Material,
  MathUtils,
  type Mesh,
  NotEqualStencilFunc,
  PerspectiveCamera,
  ReplaceStencilOp,
  ShaderMaterial,
} from "three";
import { FILL_MS, NEON_FADE_MS, TAPS_PER_PLAYER, type Genome, type ReactionKind } from "@/lib/protocol";
import { BettaCanvas, stagePoint } from "./BettaCanvas";
import { BettaModel } from "./BettaModel";
import { crackLines } from "./cracks";
import { GridFillerFish } from "./GridFillerFish";
import { GridReaction, type GridReactionEvent } from "./GridReaction";
import { GrowOrbit } from "./GrowOrbit";
import { GRID_CAMERA_DISTANCE, GRID_FISH, helperSpot, STAGE_H, STAGE_W, type createGridLayout, type GridHandoff } from "./gridLayout";
import { swimmingPitch } from "./swimmingPitch";
import { ENTER_MS, ESCAPE_BREAK_MS, ESCAPE_CRACKS_MS, ESCAPE_SLOWER } from "./wake";

type Point = [number, number, number];
export type GridPlayer = {
  id: string;
  genome: Genome | null;
  slot: number;
  effort?: number;
  /** Grid stage: out of its cell, at the glass of the `helping` slot. */
  broken?: boolean;
  helping?: number | null;
  /** Its cell's edges glow in this colour from `from` until `until` (local epoch ms), fading in and out. */
  glow?: Glow;
  /** Growing up: its icons circle the fry from `from` (local epoch ms) for GROW_MS (GrowOrbit). */
  grow?: { from: number; kinds: ReactionKind[] };
};
export type Glow = { color: string; from: number; until: number };
export const FRY_GENOME: Genome = { hue: 0, saturation: 0, finLength: 0.4, boundary: 0.5, sociability: 0.4 };
type Layout = ReturnType<typeof createGridLayout>;
type Look = { yaw: number; pitch: number };
/**
 * A visitor's phone: the camera sits inside their cell, looking out of the grid.
 * `enterAt` (local epoch ms): until then the camera is outside, facing the cell;
 * from then it swims in over ENTER_MS and turns round. Null: already inside.
 */
export type Pov = { slot: number; id: string; effort: number; look: RefObject<Look>; enterAt?: number | null };
/** A visitor's phone once their betta is out: the camera faces the glass of the cell they help. */
/** `from`: the visitor's own cell, which the camera swims out of first (none: it swims in from further off). */
export type Outside = { id: string; slot: number; from?: number | null };

const DEPTH_ROWS = 5;
const Z_PITCH = 1.55;
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
const FOG = "#090f1e";
/** When the walls go, a betta in the fading grid hands over to its open-tank copy over this long. */
const RELEASE_MS = 700;
/** Placeholder lines fade over this long (seconds); the fish use the same in bettaMaterial.ts. */
const FADE_S = 1.6;
/** The projection pulls back to this many times its distance while the placeholders fill. */
const ZOOM_MAX = 2.2;
const FILL_S = FILL_MS / 1000;
/** The pull back starts this long (s) into the fill (useWakeAudio times its whoosh by it). */
export const ZOOM_START_S = 4;
/** The pull back ends as the last cubes start to fade in. */
const ZOOM_S = FILL_S - FADE_S - ZOOM_START_S;
const TAN_V = (STAGE_H / 2) / GRID_CAMERA_DISTANCE;
const TAN_H = (STAGE_W / 2) / GRID_CAMERA_DISTANCE;
/** Cages this close to the resting frame are there from the start, empty or not. */
const RESTING_REACH = 1.25;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Its cage's front edges go over this long once it breaks. */
const ESCAPE_CUT_MS = 250;
/** The wake's placeholder wanders on its way to the glass for this long (s), less and less. */
const LINGER_S = 7;
const ESCAPE_GENOME: Genome = { hue: 0, saturation: 0, finLength: 0.65, boundary: 0.5, sociability: 0.5 };
const ESCAPE_ID = "escape";
/** Cell shake: kick per degree turned (share of a cell), spring, damping, furthest it goes. */
const SHAKE_KICK = 0.04;
const SHAKE_SPRING = 60;
const SHAKE_DAMP = 9;
const SHAKE_MAX = 0.06;

/** The projection camera's distance, as a multiple of its resting one, `t` seconds into the fill. */
function zoomAt(t: number) {
  return 1 + (ZOOM_MAX - 1) * smooth(Math.min(1, Math.max(0, (t - ZOOM_START_S) / ZOOM_S)));
}

/** When zoomAt reaches `zoom` (the inverse of the smoothstep). */
function timeForZoom(zoom: number) {
  const e = Math.min(1, Math.max(0, (zoom - 1) / (ZOOM_MAX - 1)));
  const s = 0.5 - Math.sin(Math.asin(1 - 2 * e) / 3);
  return ZOOM_START_S + s * ZOOM_S;
}

function hash01(a: number, b: number, c: number) {
  let h = Math.imul(a + 1013, 73856093) ^ Math.imul(b + 2027, 19349663) ^ Math.imul(c + 3041, 83492791);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function cubeEdges([x, y, z]: Point, side: number) {
  const front: Point[] = CORNERS.map(([dx, dy]) => [x + dx * side, y + dy * side, z]);
  const rear: Point[] = front.map(([px, py]) => [px, py, z - side]);
  const frame: Point[] = [];
  const interior: Point[] = [];
  front.forEach((point, i) => {
    const next = (i + 1) % CORNERS.length;
    frame.push(point, front[next]);
    interior.push(rear[i], rear[next], point, rear[i]);
  });
  return { frame, interior };
}

function cubeCenter([x, y, z]: Point, side: number): Point {
  return [x, y, z - side / 2];
}

/**
 * Every cage and every placeholder, with when each fades in. A cube's delay
 * depends only on where it is, so a phone (which may build only the cells
 * near it, `wide` false) sees each one arrive at the same moment as the projection.
 */
function buildGrid(layout: Layout, occupied: ReadonlySet<number>, wide: boolean, own?: number) {
  const { slots, side, rows, columns, pitchX, pitchY } = layout;
  type Cell = { front: Point; quiet: boolean; fish: number; line: number; build: number; seated: boolean; slot: number };
  const cells: Cell[] = [];
  const reachX = wide ? 48 : 1;
  const reachY = wide ? 24 : 1;
  for (let layer = 0; layer <= DEPTH_ROWS; layer++) {
    for (let row = -reachY; row < rows + reachY; row++) {
      for (let column = -reachX; column < columns + reachX; column++) {
        const inFrontGrid = row >= 0 && row < rows && column >= 0 && column < columns;
        const [x, y] = stagePoint((column + 0.5) * pitchX, (row + 0.5) * pitchY);
        const z = -layer * side * Z_PITCH;
        const quiet = layer === 0 && inFrontGrid;
        // How far back the camera must be for this cube to be in frame.
        const needed = (Math.max(Math.abs(x) / TAN_H, Math.abs(y) / TAN_V) + z - side / 2) / GRID_CAMERA_DISTANCE;
        if (wide && needed > ZOOM_MAX) continue;
        const slot = quiet
          ? slots.findIndex((c) => Math.abs(c.x - (column + 0.5) * pitchX) < 1 && Math.abs(c.y - (row + 0.5) * pitchY) < 1)
          : -1;
        const h = hash01(column, row, layer);
        const fish = quiet
          ? 0.6 + h * 3.4
          : needed <= 1
            ? 2.2 + layer * 0.7 + h * 3.2
            : Math.min(FILL_S - FADE_S, timeForZoom(needed) - 0.3 + h * 1.6);
        // The projection has the cages near its frame from the start. A phone has only
        // its own until the fill, and every other cage comes in with its fish.
        const line = wide ? (needed <= RESTING_REACH ? -1e3 : fish) : slot >= 0 && slot === own ? -1e3 : fish;
        // After the dive the projection's resting cages appear one by one (front first), in the deep water.
        const build = wide && line < 0 ? layer * 0.55 + h * 3.8 : 0;
        cells.push({ front: [x, y, z], quiet, fish, line, build, seated: occupied.has(slot), slot });
      }
    }
  }
  // The wake: the empty front cell nearest the middle is the one that breaks out
  // (the same one on the projection and on every phone, which build every front cell).
  const escape = cells.filter((cell) => cell.quiet && !cell.seated && cell.slot >= 0)
    .sort((a, b) => Math.hypot(a.front[0], a.front[1]) - Math.hypot(b.front[0], b.front[1]))[0];

  const positions: number[] = [];
  const colors: number[] = [];
  const lineDelays: number[] = [];
  const builds: number[] = [];
  const cuts: number[] = [];
  const quietFront = new Color("#60646b");
  const quietDepth = new Color("#49566e");
  const distant = new Color("#242936");
  cells.forEach((cell) => {
    const { front, quiet, line } = cell;
    const { frame, interior } = cubeEdges(front, side);
    for (const [points, color, isFrame] of [[frame, quiet ? quietFront : distant, true], [interior, quiet ? quietDepth : distant, false]] as const) {
      for (const p of points) {
        positions.push(...p);
        colors.push(color.r, color.g, color.b);
        lineDelays.push(line);
        builds.push(cell.build);
        cuts.push(isFrame && cell === escape ? 1 : 0);
      }
    }
  });
  const lines = new BufferGeometry();
  lines.setAttribute("position", new Float32BufferAttribute(positions, 3));
  lines.setAttribute("color", new Float32BufferAttribute(colors, 3));
  lines.setAttribute("delay", new Float32BufferAttribute(lineDelays, 1));
  lines.setAttribute("cut", new Float32BufferAttribute(cuts, 1));
  lines.setAttribute("build", new Float32BufferAttribute(builds, 1));
  const empty = cells.filter((cell) => !cell.seated);
  return {
    lines,
    centers: empty.map(({ front }) => cubeCenter(front, side)),
    delays: empty.map((cell) => cell.fish),
    /** Which placeholder (index into centers) breaks out in the wake, and its slot. */
    escape: escape ? { index: empty.indexOf(escape), slot: escape.slot } : null,
    /** When each front slot's cage appears after the dive (seconds), for the visitor cells drawn on their own. */
    slotBuild: new Map(cells.filter((cell) => cell.slot >= 0 && cell.quiet).map((cell) => [cell.slot, cell.build])),
  };
}

/**
 * The grid of cubes.
 * `fillStart`: local epoch ms the placeholders started (null = not yet). `full`: everything is there already.
 * `pov`: render from inside one visitor's cell; `outside`: from in front of the cell they help.
 * `leaving`: only the cubes and the fading bettas, on a clear background, so
 * the open tank shows through while the grid fades away.
 */
export function GridTank({ players, layout, fillStart = null, full = false, pov, outside, leaving = false, reactions = [], handoff, looks, shake, escapeFrom = null, buildStart = null }: {
  players: GridPlayer[];
  layout: Layout;
  fillStart?: number | null;
  full?: boolean;
  pov?: Pov;
  outside?: Outside;
  leaving?: boolean;
  reactions?: GridReactionEvent[];
  /** Projection only: freed bettas report where they are, for the open tank to start them there. */
  handoff?: GridHandoff;
  /** Projection, grid stage: where each visitor's phone looks, latest sample per id (a new object per sample). */
  looks?: ReadonlyMap<string, Look>;
  /** Projection: how hard the view trembles, 0–1, read every frame. */
  shake?: () => number;
  /** Projection: local epoch ms the placeholder's breakout began (0 = long done), or null. */
  escapeFrom?: number | null;
  /** Projection, after the dive: local epoch ms the cages start to appear one by one (null = all there). */
  buildStart?: number | null;
}) {
  const wide = !pov;
  const occupiedKey = players.map((p) => p.slot).sort((a, b) => a - b).join(",");
  const grid = useMemo(
    () => buildGrid(layout, new Set(occupiedKey ? occupiedKey.split(",").map(Number) : []), wide, pov?.slot),
    [layout, occupiedKey, wide, pov?.slot],
  );
  useEffect(() => () => grid.lines.dispose(), [grid]);
  const clock = useRef({ fillStart, full });
  clock.current = { fillStart, full };
  const elapsed = useMemo(() => () => {
    const { fillStart: start, full: done } = clock.current;
    return done ? 1e6 : start === null ? -1 : (Date.now() - start) / 1000;
  }, []);
  const buildAt = useRef(buildStart);
  buildAt.current = buildStart;
  const built = useMemo(() => () => (buildAt.current === null ? 1e6 : (Date.now() - buildAt.current) / 1000), []);

  const { slots, side } = layout;
  const me = pov?.id ?? outside?.id;
  // A phone swimming into its cell sees its own fish until the camera passes it.
  const enterAt = pov?.enterAt ?? null;
  const passed = useReachedAt(enterAt === null ? null : enterAt + ENTER_MS * 0.45);
  const inside = !!pov && (enterAt === null || passed);
  // The breakout, for the parts drawn on the GPU every frame: the placeholder leaves its instance, its front edges go.
  const escapeAt = useRef(escapeFrom);
  escapeAt.current = escapeFrom;
  const sinceBreak = useMemo(() => () => {
    const from = escapeAt.current;
    return from === null || !grid.escape ? -1 : Date.now() - from - ESCAPE_BREAK_MS;
  }, [grid]);
  const hidden = useMemo(() => () => (sinceBreak() >= 0 ? grid.escape?.index ?? -1 : -1), [grid, sinceBreak]);
  const cut = useMemo(() => () => {
    const t = sinceBreak();
    return t < 0 ? 1 : Math.max(0, 1 - t / ESCAPE_CUT_MS);
  }, [sinceBreak]);
  // The grey fish always ends in front of a visitor's cell: the nearest one whose glass
  // is still closed, else the nearest visitor's cell at all; only with no visitor seated does it stay.
  const escapeSlot = grid.escape?.slot;
  const nearestTo = (from: number) => (a: number, b: number) =>
    Math.hypot(slots[a].x - slots[from].x, slots[a].y - slots[from].y) - Math.hypot(slots[b].x - slots[from].x, slots[b].y - slots[from].y);
  const escapeTarget = escapeSlot === undefined ? undefined
    : players.filter((player) => player.genome && !player.broken).map((player) => player.slot).sort(nearestTo(escapeSlot))[0]
      ?? players.map((player) => player.slot).filter((slot) => slot !== escapeSlot).sort(nearestTo(escapeSlot))[0]
      ?? escapeSlot;
  // Fog distances are measured from the camera: the middle of a cell, in front
  // of the glass, or the projection's camera, which moves (ProjectionCamera keeps the fog with it).
  const endOfGrid = pov ? (DEPTH_ROWS * Z_PITCH + 2) * side
    : outside ? (DEPTH_ROWS * Z_PITCH + 3) * side
    : GRID_CAMERA_DISTANCE + (DEPTH_ROWS * Z_PITCH + 1) * side;
  const fogNear = pov ? side * 0.6 : outside ? side * 1.6 : GRID_CAMERA_DISTANCE + side * 0.7;

  return (
    <BettaCanvas background={null} distance={GRID_CAMERA_DISTANCE} scenery={(
      <>
        {!leaving && <PaintedWater variant={pov || outside ? "deep" : "seabed"} followCamera={!!pov} />}
        {pov && <PovCamera center={cubeCenter(stagePoint(slots[pov.slot].x, slots[pov.slot].y), side)} side={side}
          look={pov.look} enterAt={enterAt} />}
        {outside && <OutsideCamera slot={slots[outside.slot]} side={side}
          from={outside.from == null ? null : cubeCenter(stagePoint(slots[outside.from].x, slots[outside.from].y), side)} />}
        {!pov && !outside && <ProjectionCamera elapsed={elapsed} pullBack={!full} side={side} shake={shake} />}
        <fog attach="fog" args={[FOG, fogNear, endOfGrid]} />
        <LatticeLines geometry={grid.lines} elapsed={elapsed} cut={cut} built={built} />
      </>
    )}>
      <GridFillerFish centers={grid.centers} delays={grid.delays} elapsed={elapsed} size={side * 0.39} hidden={hidden} />
      {players.map((player) => {
        const { x, y } = slots[player.slot];
        return (
          <VisitorCell key={player.id} player={player} x={x} y={y} side={side}
            appearAt={buildStart === null ? undefined : buildStart + (grid.slotBuild.get(player.slot) ?? 0) * 1000}
            reactions={reactions.filter(({ playerId }) => playerId === player.id)}
            inside={pov?.id === player.id && inside ? pov.effort : undefined}
            cracked={outside?.slot === player.slot || wide ? player.effort ?? 0 : undefined}
            look={looks && !player.broken && !leaving ? () => looks.get(player.id) : undefined}
            empty={leaving} />
        );
      })}
      {/* A phone helping from outside sees only the cells: nothing swimming in front of the glass it pushes. */}
      {!outside && escapeFrom !== null && escapeSlot !== undefined && escapeTarget !== undefined && (
        <Escape from={escapeFrom} slot={escapeSlot} target={escapeTarget} layout={layout} leaving={leaving} />
      )}
      {!outside && players.map((player) => player.broken && player.genome && player.id !== me && (
        <FreeBetta key={player.id} player={player} genome={player.genome} layout={layout} leaving={leaving} handoff={handoff} />
      ))}
    </BettaCanvas>
  );
}

/**
 * A visitor's betta and the highlighted edges of its cell. `inside` (their taps) means
 * the camera is this betta: draw the cube around it, not the fish, and the
 * cracks on the front glass it is looking through. `cracked`: the camera is in
 * front of this cell, so draw its cracks on the glass from outside too.
 */
function VisitorCell({ player, x, y, side, reactions, inside, cracked, look, empty = false, appearAt }: {
  player: GridPlayer;
  x: number;
  y: number;
  side: number;
  reactions: GridReactionEvent[];
  inside?: number;
  cracked?: number;
  /** The projection: where this visitor's phone looks; turning it shakes the cell. */
  look?: () => Look | undefined;
  /** The walls are down: just the cube's lines, and the betta fading quickly as the open tank's copy takes over. */
  empty?: boolean;
  /** After the dive: the cell (and its fry) appears at this local epoch ms, with its cage. */
  appearAt?: number;
}) {
  // Lines are drawn around the cube's centre, so their points stay the same objects across renders.
  const { center, frame, interior } = useMemo(() => {
    const front = stagePoint(x, y);
    const middle = cubeCenter(front, side);
    const edges = cubeEdges(front, side);
    const local = (points: Point[]) => points.map(([px, py, pz]): Point => [px - middle[0], py - middle[1], pz - middle[2]]);
    return { center: middle, frame: local(edges.frame), interior: local(edges.interior) };
  }, [x, y, side]);
  const [releasedAt] = useState(Date.now);
  const broken = !!player.broken;
  // After the dive, each fry rings one letter bell as its cell appears (a note of its own, from its id).
  useEffect(() => {
    if (appearAt === undefined) return;
    const wait = appearAt - Date.now();
    if (wait < -300) return;
    const timer = setTimeout(() => chime(bellIndex(player.id)), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [appearAt, player.id]);
  // Every edge of the cube, for the neon.
  const edges = useMemo(() => [...frame, ...interior], [frame, interior]);
  // Each turn of the phone kicks the cell the way its fish turned (turning right looks
  // toward −x, as the projection sees it); a spring brings it back.
  const group = useRef<Group>(null);
  const kick = useRef<{ prev?: Look; x: number; y: number; vx: number; vy: number }>({ x: 0, y: 0, vx: 0, vy: 0 });
  useFrame((_, delta) => {
    const object = group.current;
    if (!object) return;
    if (appearAt !== undefined) {
      const t = (Date.now() - appearAt) / 1000;
      object.visible = t >= 0;
      object.scale.setScalar(t >= 0 && t < 0.6 ? 0.9 + 0.1 * Math.sin((t / 0.6) * Math.PI / 2) : 1);
    }
    if (!look) return;
    const k = kick.current;
    const dt = Math.min(delta, 0.05);
    const now = look();
    if (now && now !== k.prev) {
      if (k.prev) {
        k.vx -= MathUtils.clamp(now.yaw - k.prev.yaw, -20, 20) * side * SHAKE_KICK;
        k.vy += MathUtils.clamp(now.pitch - k.prev.pitch, -20, 20) * side * SHAKE_KICK;
      }
      k.prev = now;
    }
    k.vx += (-k.x * SHAKE_SPRING - k.vx * SHAKE_DAMP) * dt;
    k.vy += (-k.y * SHAKE_SPRING - k.vy * SHAKE_DAMP) * dt;
    k.x = MathUtils.clamp(k.x + k.vx * dt, -side * SHAKE_MAX, side * SHAKE_MAX);
    k.y = MathUtils.clamp(k.y + k.vy * dt, -side * SHAKE_MAX, side * SHAKE_MAX);
    object.position.set(center[0] + k.x, center[1] + k.y, center[2]);
    object.rotation.z = (k.x / side) * 0.6;
  });
  return (
    <group ref={group} position={center} visible={appearAt === undefined || Date.now() >= appearAt}>
      <Line points={interior} segments color="#97a9c8" lineWidth={1.15} fog toneMapped={false}
        transparent={broken} opacity={broken ? 0.45 : 1} />
      {/* A broken cell has lost its front glass. */}
      {!broken && <Line points={frame} segments color="#f5e4dd" lineWidth={1.6} fog toneMapped={false} />}
      {player.glow && !broken && <NeonFrame points={edges} glow={player.glow} />}
      {empty && player.genome && !broken && (
        <FadeIn from={releasedAt} out duration={RELEASE_MS}>
          <BettaModel genome={player.genome} seed={player.id} size={side * GRID_FISH} />
        </FadeIn>
      )}
      {!empty && (
        <>
          {/* The rear glass softens overlapping cells without hiding the grid entirely. */}
          <mesh position={[0, 0, -side / 2 + 1]} renderOrder={1}>
            <planeGeometry args={[side, side]} />
            <meshBasicMaterial color="#030507" opacity={0.56} transparent depthWrite={false} />
          </mesh>
          <mesh position={[0, -side / 2 + 1, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[side, side]} />
            <meshBasicMaterial color="#344052" opacity={0.21} transparent depthWrite={false} side={DoubleSide} />
          </mesh>
          {inside === undefined
            ? !broken && <BettaModel genome={player.genome ?? FRY_GENOME} seed={player.id} size={side * GRID_FISH}
                growth={player.genome ? 1 : 0} juvenile />
            : !broken && <FrontCracks id={player.id} effort={inside} side={side} />}
          {cracked !== undefined && !broken && <FrontCracks id={player.id} effort={cracked} side={side} />}
          {player.grow && !broken && inside === undefined && <GrowOrbit from={player.grow.from} kinds={player.grow.kinds} side={side} />}
          {reactions.map((reaction) => (
            <GridReaction key={reaction.id} reaction={reaction} side={side} base={center} />
          ))}
        </>
      )}
    </group>
  );
}

/**
 * Neon on a cell's edges: a bright line inside wide faint ones, for the blur of a glow.
 * Three edges meet at every corner, so each layer marks the stencil (its own
 * value) and draws a pixel only once: the corners don't pile up into bright rings.
 */
const NEON_LAYERS: [width: number, opacity: number][] = [[2.5, 1], [8, 0.55], [18, 0.28], [34, 0.12]];

function NeonFrame({ points, glow }: { points: Point[]; glow: Glow }) {
  const group = useRef<Group>(null);
  const level = useRef(0);
  const span = useRef(glow);
  span.current = glow;
  useFrame((_, delta) => {
    const object = group.current;
    if (!object) return;
    const now = Date.now();
    const on = now >= span.current.from && now < span.current.until;
    // Up softly; down to nothing within NEON_FADE_MS of `until` (the pull back waits for that).
    level.current = on ? MathUtils.damp(level.current, 1, 2.6, Math.min(delta, 0.05))
      : now < span.current.from ? 0
      : Math.min(level.current, Math.max(0, 1 - (now - span.current.until) / NEON_FADE_MS));
    object.visible = level.current > 0.01;
    object.children.forEach((child, i) => {
      const material = (child as Mesh).material as Material | undefined;
      if (material) material.opacity = NEON_LAYERS[i][1] * level.current;
    });
  });
  return (
    <group ref={group} visible={false}>
      {NEON_LAYERS.map(([width], i) => (
        <Line key={width} points={points} segments color={glow.color} lineWidth={width}
          transparent opacity={0} depthWrite={false} toneMapped={false}
          stencilWrite stencilRef={i + 1} stencilFunc={NotEqualStencilFunc} stencilZPass={ReplaceStencilOp} />
      ))}
    </group>
  );
}

/** True once Date.now() reaches `at` (local epoch ms); false while it is null. */
function useReachedAt(at: number | null) {
  const [reached, setReached] = useState<number | null>(null);
  useEffect(() => {
    if (at === null || !Number.isFinite(at)) return;
    const timer = setTimeout(() => setReached(at), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [at]);
  return at !== null && reached === at;
}

/**
 * A betta whose cell broke: it swims out through the open front to the glass
 * of the cell its visitor helps, waits there, and moves on when that one breaks.
 */
function FreeBetta({ player, genome, layout, leaving, handoff, gray = false, slower = 1, linger = false, front = false }: {
  player: GridPlayer;
  genome: Genome;
  layout: Layout;
  leaving: boolean;
  handoff?: GridHandoff;
  /** The wake's placeholder: a grey adult. */
  gray?: boolean;
  /** Swims the same path this many times slower (the wake's placeholder). */
  slower?: number;
  /** Lingers on the way, wandering in slow loops that narrow onto the glass (the wake's placeholder). */
  linger?: boolean;
  /** Settle square in front of the glass's middle (the wake's placeholder), not off to one side like a helper. */
  front?: boolean;
}) {
  const { slots, side } = layout;
  const group = useRef<Group>(null);
  const target = slots[player.helping ?? player.slot] ?? slots[player.slot];
  const goal = useRef<Point>([0, 0, 0]);
  const spot = front ? { x: target.x, y: target.y + side * 0.06, z: side * 0.42 } : helperSpot(player.id, target, side);
  const [goalX, goalY] = stagePoint(spot.x, spot.y);
  goal.current = [goalX, goalY, spot.z];
  const motion = useRef<{ p: Point; v: Point; dir: 1 | -1; since: number } | null>(null);
  const [fadeFrom] = useState(Date.now);

  useFrame(({ clock }, delta) => {
    const object = group.current;
    if (!object) return;
    const dt = Math.min(delta, 0.05);
    const home = cubeCenter(stagePoint(slots[player.slot].x, slots[player.slot].y), side);
    const m = motion.current ??= { p: leaving ? [...goal.current] : home, v: [0, 0, 0], dir: 1, since: clock.elapsedTime };
    if (!leaving) {
      // Lingering: the goal wanders in slow, uneven loops around the glass, narrowing to nothing over LINGER_S,
      // so the fish dawdles and curves its way there instead of making straight for it.
      const s = clock.elapsedTime - m.since;
      const left = linger ? Math.max(0, 1 - s / LINGER_S) : 0;
      const wander = left * left * (3 - 2 * left) * side * 0.8;
      const aim: Point = [
        goal.current[0] + wander * (1.3 * Math.sin(s * 0.62 + 0.4) + 0.4 * Math.sin(s * 1.37)),
        goal.current[1] + wander * (0.7 * Math.sin(s * 0.83 + 2.1) + 0.25 * Math.sin(s * 1.9 + 1)),
        goal.current[2] + wander * 0.6 * Math.sin(s * 0.47 + 1.3),
      ];
      // A soft spring with a speed limit: it leaves its cell in a hurry and settles at the glass.
      // Slower by k: the spring's stiffness over k², its damping and speed limit over k.
      const stiff = 5 / (slower * slower), damp = 3.4 / slower, limit = 320 / slower;
      for (let i = 0; i < 3; i++) m.v[i] += ((aim[i] - m.p[i]) * stiff - m.v[i] * damp) * dt;
      const speed = Math.hypot(...m.v);
      if (speed > limit) m.v = m.v.map((v) => v * limit / speed) as Point;
      for (let i = 0; i < 3; i++) m.p[i] += m.v[i] * dt;
    }
    const t = clock.elapsedTime + player.id.length;
    object.position.set(m.p[0], m.p[1] + Math.sin(t * 1.3) * side * 0.03, m.p[2]);
    // Face where it swims; at rest, face the glass's middle.
    if (m.v[0] > 12) m.dir = 1;
    else if (m.v[0] < -12) m.dir = -1;
    else if (Math.hypot(...m.v) < 6) m.dir = goal.current[0] < stagePoint(target.x, target.y)[0] ? 1 : -1;
    object.rotation.y = MathUtils.damp(object.rotation.y, m.dir === 1 ? 0 : Math.PI, 6, dt);
    // Climbing or diving to another row, it leans into it without standing on its tail.
    object.rotation.z = MathUtils.clamp(swimmingPitch(m.v[0], -m.v[1]), -0.55, 0.55);
    // Seen from the projection's resting camera.
    const scale = GRID_CAMERA_DISTANCE / (GRID_CAMERA_DISTANCE - object.position.z);
    handoff?.set(player.id, {
      x: STAGE_W / 2 + object.position.x * scale,
      y: STAGE_H / 2 - object.position.y * scale,
      size: side * GRID_FISH * scale,
    });
  });

  const fish = <BettaModel genome={genome} seed={player.id} size={side * GRID_FISH} followHeading gray={gray} />;
  return (
    <group ref={group}>
      {leaving ? <FadeIn from={fadeFrom} out duration={RELEASE_MS}>{fish}</FadeIn> : fish}
    </group>
  );
}

/**
 * The wake's placeholder breaking out on its own: its glass cracks line by
 * line (ESCAPE_CRACKS_MS), then at ESCAPE_BREAK_MS it is out (GridTank hides its instance and its cage's
 * front edges) and swims to the glass of the nearest visitor's cell.
 */
function Escape({ from, slot, target, layout, leaving }: {
  from: number;
  slot: number;
  target: number;
  layout: Layout;
  leaving: boolean;
}) {
  const { slots, side } = layout;
  // How many cracks so far, and 1 + that once it has broken.
  const progress = () => {
    const t = Date.now() - from;
    return t >= ESCAPE_BREAK_MS ? Infinity : ESCAPE_CRACKS_MS.filter((at) => t >= at).length;
  };
  const [cracks, setCracks] = useState(progress);
  const out = cracks === Infinity;
  useEffect(() => {
    if (out) return;
    const timer = setInterval(() => setCracks(progress()), 50);
    return () => clearInterval(timer);
    // progress() reads only `from`.
  }, [from, out]);
  const center = useMemo(() => cubeCenter(stagePoint(slots[slot].x, slots[slot].y), side), [slots, slot, side]);
  if (!out) {
    return (
      <group position={center}>
        <FrontCracks id={ESCAPE_ID} effort={cracks * (TAPS_PER_PLAYER / ESCAPE_CRACKS_MS.length)} side={side} />
      </group>
    );
  }
  return (
    <FreeBetta player={{ id: ESCAPE_ID, genome: ESCAPE_GENOME, slot, broken: true, helping: target }}
      genome={ESCAPE_GENOME} layout={layout} leaving={leaving} gray slower={ESCAPE_SLOWER} linger front />
  );
}

/** The same cracks the projection draws on this cell, on the front glass. */
function FrontCracks({ id, effort, side }: { id: string; effort: number; side: number }) {
  const lines = useMemo(
    () => crackLines(id, effort).map((line) =>
      line.map(([u, v]): Point => [(u - 0.5) * side, (0.5 - v) * side, side / 2 + 0.5])),
    [id, effort, side],
  );
  return (
    <>
      {lines.map((points, k) => (
        <Line key={k} points={points} color="#e8e8e8" lineWidth={1.4} transparent opacity={0.8} toneMapped={false} />
      ))}
    </>
  );
}

const rad = Math.PI / 180;

/**
 * The projection's camera. While the placeholders fill it pulls straight back
 * (zoomAt), so the tank seems to go on and on; for the grid stage it eases
 * back in, so the cells sit where the cracks and the open tank expect them.
 * The fog moves with it.
 */
function ProjectionCamera({ elapsed, pullBack, side, shake }: {
  elapsed: () => number;
  pullBack: boolean;
  side: number;
  shake?: () => number;
}) {
  const { camera, scene } = useThree();
  const tremble = useRef(0);
  useFrame(({ clock }, delta) => {
    // The room's pressure: a slow sway with a fine shiver on top, a few pixels at most.
    if (shake) {
      const amount = tremble.current = MathUtils.damp(tremble.current, shake(), 1.6, Math.min(delta, 0.05));
      const t = clock.elapsedTime;
      camera.position.x = amount * (Math.sin(t * 0.7) * 3 + Math.sin(t * 12.3) * 0.7);
      camera.position.y = amount * (Math.sin(t * 0.53 + 1) * 1.6 + Math.sin(t * 17.9) * 0.5);
    }
    const target = GRID_CAMERA_DISTANCE * (pullBack ? zoomAt(elapsed()) : 1);
    const z = camera.position.z;
    camera.position.z = pullBack ? target : z + (target - z) * Math.min(1, delta * 1.4);
    if (scene.fog instanceof Fog) {
      scene.fog.near = camera.position.z + side * 0.7;
      scene.fog.far = camera.position.z + (DEPTH_ROWS * Z_PITCH + 1) * side;
    }
  });
  return null;
}

/** The swim to a cell to help: out of one's own (s), to another (s), and in from afar with no cell of one's own (s). */
const SWIM_OUT_S = 3.2;
const SWIM_ON_S = 1.8;
const SWIM_IN_S = 2.6;
/** How far in front of the glass (sides) the swim passes, so the packed cells around show on the way. */
const SWIM_BACK = 2.8;

/**
 * The phone's camera once its betta is out: in front of the glass it is
 * helping to break. It gets there by swimming: the first time out of its own
 * cell (`from`, where PovCamera left it, facing the room), through the broken
 * glass, turning round to the grid and drawing back, across the water and in
 * to the cell; later, from one cell to the next, back a little, across, in.
 * Without a cell of its own it swims in from further off.
 */
function OutsideCamera({ slot, side, from }: { slot: { x: number; y: number }; side: number; from: Point | null }) {
  const camera = useThree((state) => state.camera);
  const swim = useRef<{ key: string; start: Point; yaw: number; fov: number; at: number; s: number } | null>(null);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.near = side * 0.05;
    camera.far = (DEPTH_ROWS * Z_PITCH + 6) * side;
    camera.updateProjectionMatrix();
  }, [camera, side]);
  useFrame(() => {
    const [x, y] = stagePoint(slot.x, slot.y);
    const z = side * 1.45;
    const key = `${x},${y}`;
    const now = performance.now();
    if (swim.current?.key !== key) {
      const first = swim.current === null;
      const fov = camera instanceof PerspectiveCamera ? camera.fov : OUTSIDE_FOV;
      swim.current = first && from
        ? { key, start: [from[0], from[1], from[2] - side * 0.25], yaw: Math.PI, fov: 80, at: now, s: SWIM_OUT_S }
        : first
          ? { key, start: [x, y, side * (SWIM_BACK + 3)], yaw: 0, fov: OUTSIDE_FOV, at: now, s: SWIM_IN_S }
          : { key, start: [camera.position.x, camera.position.y, camera.position.z], yaw: camera.rotation.y, fov, at: now, s: SWIM_ON_S };
    }
    const { start, yaw, fov, at, s } = swim.current;
    const t = Math.min(1, (now - at) / 1000 / s);
    const k = smooth(t);
    // A cubic through the water: back out to SWIM_BACK in front of the grid, across, then in to the glass.
    const back = side * SWIM_BACK;
    const u = 1 - k;
    const along = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * k * b + 3 * u * k * k * c + k * k * k * d;
    // A slow sway while it swims, gone by the time it arrives.
    const sway = Math.sin(t * Math.PI) * side * 0.04;
    camera.position.set(
      along(start[0], start[0], x, x),
      along(start[1], start[1], y, y) + Math.sin(t * Math.PI * 3) * sway,
      along(start[2], Math.max(start[2], back), back, z),
    );
    // Turned round from the room to the grid in the first part of the way out.
    const turn = smooth(Math.min(1, t / 0.45));
    camera.rotation.set(0, MathUtils.lerp(yaw, 0, turn), Math.sin(t * Math.PI * 2) * 0.03 * (1 - t), "YXZ");
    if (camera instanceof PerspectiveCamera) {
      const lens = MathUtils.lerp(fov, OUTSIDE_FOV, turn);
      if (Math.abs(camera.fov - lens) > 0.01) {
        camera.fov = lens;
        camera.updateProjectionMatrix();
      }
    }
  });
  return null;
}

/** The phone's camera waiting outside its cell: its vertical field of view (deg). */
export const OUTSIDE_FOV = 64;

/**
 * How far (in sides) that camera waits in front of the glass: far enough back
 * that the whole cell (and its glow) fits a portrait screen. CubeExit lands on this view.
 */
export function outsideDistance(aspect: number) {
  return Math.max(1.45, 0.64 / (Math.tan((OUTSIDE_FOV / 2) * rad) * Math.min(1, aspect)));
}

/**
 * The phone's camera, inside its cell. It faces out of the grid (+z),
 * so turning right looks toward −x: the cells to the visitor's left on the
 * projection, exactly as they would be for a fish looking back at the room.
 * Before `enterAt` it waits outside, facing the cell (as the Helper's camera
 * does); then it swims in through the glass and turns round to face the room.
 */
function PovCamera({ center, side, look, enterAt }: {
  center: Point;
  side: number;
  look: RefObject<Look>;
  enterAt: number | null;
}) {
  const camera = useThree((state) => state.camera);
  const eased = useRef<Look | null>(null);
  const settled = useRef(enterAt === null);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.near = side * 0.05;
    camera.far = (DEPTH_ROWS * Z_PITCH + 6) * side;
    camera.updateProjectionMatrix();
  }, [camera, side]);
  useFrame((_, delta) => {
    const [cx, cy, cz] = center;
    const t = enterAt === null ? 1 : (Date.now() - enterAt) / ENTER_MS;
    const lens = (fov: number) => {
      if (!(camera instanceof PerspectiveCamera) || Math.abs(camera.fov - fov) < 0.01) return;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };
    if (t < 1) {
      settled.current = false;
      // Outside (outsideDistance); through the glass to the middle; then turn round, toward the back.
      const aspect = camera instanceof PerspectiveCamera ? camera.aspect : 1;
      const outside = cz + side / 2 + side * outsideDistance(aspect);
      const middle = cz + side * 0.1;
      const swim = smooth(Math.min(1, Math.max(0, t / 0.6)));
      const turn = smooth(Math.min(1, Math.max(0, (t - 0.6) / 0.4)));
      camera.position.set(cx, cy, MathUtils.lerp(MathUtils.lerp(outside, middle, swim), cz - side * 0.25, turn));
      camera.rotation.set(0, Math.PI * turn, 0, "YXZ");
      lens(MathUtils.lerp(MathUtils.lerp(OUTSIDE_FOV, 72, swim), 80, turn));
      return;
    }
    lens(80);
    // Just turned round: look on from straight ahead (the phone recentres at the same moment).
    if (!settled.current) {
      settled.current = true;
      eased.current = { yaw: 0, pitch: 0 };
    }
    const target = look.current ?? { yaw: 0, pitch: 0 };
    const now = eased.current ?? { ...target };
    const k = Math.min(1, delta * 10);
    now.yaw += (target.yaw - now.yaw) * k;
    now.pitch += (target.pitch - now.pitch) * k;
    eased.current = now;
    // Sit toward the back of the cell, so the open front frames the view.
    camera.position.set(cx, cy, cz - side * 0.25);
    camera.rotation.set(now.pitch * rad, Math.PI - now.yaw * rad, 0, "YXZ");
  });
  return null;
}

const linesVertex = /* glsl */ `
  attribute float delay;
  attribute float cut;
  attribute float build;
  uniform float elapsed;
  uniform float built;
  uniform float fadeTime;
  uniform float cutOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vDepth;
  void main() {
    vColor = color;
    vAlpha = clamp((elapsed - delay) / fadeTime, 0., 1.) * mix(1., cutOpacity, cut) * clamp((built - build) / .9, 0., 1.);
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const linesFragment = /* glsl */ `
  uniform vec3 fogColor;
  uniform float fogNear;
  uniform float fogFar;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vDepth;
  void main() {
    if (vAlpha < .01) discard;
    vec3 color = mix(vColor, fogColor, smoothstep(fogNear, fogFar, vDepth));
    gl_FragColor = vec4(color, vAlpha);
    #include <colorspace_fragment>
  }
`;

/** The cages' edges: the near ones always, the far ones as the fill reaches them. */
function LatticeLines({ geometry, elapsed, cut, built }: { geometry: BufferGeometry; elapsed: () => number; cut?: () => number; built: () => number }) {
  const scene = useThree((state) => state.scene);
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: linesVertex,
    fragmentShader: linesFragment,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      elapsed: { value: -1 },
      built: { value: 1e6 },
      fadeTime: { value: FADE_S },
      cutOpacity: { value: 1 },
      fogColor: { value: new Color(FOG) },
      fogNear: { value: 0 },
      fogFar: { value: 1 },
    },
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    material.uniforms.elapsed.value = elapsed();
    material.uniforms.built.value = built();
    material.uniforms.cutOpacity.value = cut?.() ?? 1;
    if (scene.fog instanceof Fog) {
      material.uniforms.fogNear.value = scene.fog.near;
      material.uniforms.fogFar.value = scene.fog.far;
    }
  });
  return <lineSegments geometry={geometry} material={material} frustumCulled={false} />;
}

type Faded = Material & { userData: { fade?: { opacity: number; transparent: boolean } } };

/**
 * Fades everything inside in (or `out`) from `from` (epoch ms) over `duration`.
 * Walks the subtree each frame while fading, since the betta mounts once its texture loads.
 */
function FadeIn({ from, out = false, duration = RELEASE_MS, children }: {
  from: number | null;
  out?: boolean;
  duration?: number;
  children: React.ReactNode;
}) {
  const group = useRef<Group>(null);
  const start = useRef(from);
  const finished = useRef(from === null);
  useFrame(() => {
    if (finished.current || !group.current || start.current === null) return;
    const t = Math.min(1, Math.max(0, (Date.now() - start.current) / duration));
    const eased = out ? 1 - t * t * (3 - 2 * t) : t * t * (3 - 2 * t);
    group.current.traverse((object) => {
      const material = (object as Mesh).material as Faded | Faded[] | undefined;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        if (!m.userData.fade) {
          m.userData.fade = { opacity: m.opacity, transparent: m.transparent };
          m.transparent = true;
          m.needsUpdate = true;
        }
        m.opacity = m.userData.fade.opacity * eased;
        if (t >= 1 && !out) {
          m.transparent = m.userData.fade.transparent;
          m.needsUpdate = true;
          delete m.userData.fade;
        }
      }
    });
    if (t >= 1) finished.current = true;
  });
  return <group ref={group}>{children}</group>;
}
