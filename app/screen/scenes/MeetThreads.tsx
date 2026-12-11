"use client";

// Open stage: a thread of light between two alike bettas that have met
// (Open.tsx adds the pair to `threads` on `near` or `bump` when
// genomeDistance < SIMILAR). It runs from one to the other, sagging a little
// and swaying, coloured from one betta's body colour to the other's. It shows
// only while the two are close (SHOW_D, gone by HIDE_D), fading in over
// RISE_S and out over FALL_S, so no long lines cross the tank. Once met, the
// pair need not touch again: coming close is enough for the thread to show,
// glowing brighter for a moment as it does. One ribbon mesh for every thread,
// additive, behind the fish (as CurrentTraces draws the water's traces).

import { useFrame } from "@react-three/fiber";
import { useMemo, type RefObject } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, MathUtils } from "three";
import type { Genome } from "@/lib/protocol";
import { bettaBodyColor } from "./bettaMaterial";
import { STAGE_H, STAGE_W } from "./gridLayout";

/** `seen`: how much it shows now (0–1, eased toward its distance's), and whether it was showing last frame. */
export type Thread = { a: string; b: string; born: number; met: number; seen?: number; showing?: boolean };
type Ends = { x: number; y: number; depth: number; genome: Genome };

const MAX_THREADS = 80;
const SEGMENTS = 28;
const VERTS = (SEGMENTS + 1) * 2;
/** Half the ribbon's width, in stage px at depth 0. */
const HALF_WIDTH = 6;
/** Fully there within SHOW_D (stage px, depth counted at 0.65 as encounters do), gone beyond HIDE_D. */
const SHOW_D = 260;
const HIDE_D = 420;
const RISE_S = 0.6;
const FALL_S = 1.2;
const BASE = 0.55;
/** A meeting again brightens the thread by this much, dying away over GLOW_S. */
const GLOW = 0.55;
const GLOW_S = 1.4;
/** The thread sags by this share of its length, swaying. */
const SAG = 0.1;
/** Towards white, so the threads read as light rather than paint. */
const LIGHTEN = 0.3;

const vertex = /* glsl */ `
  attribute float side;
  attribute float strength;
  attribute vec3 pigment;
  varying float crossSection;
  varying float threadStrength;
  varying vec3 threadColor;
  void main() {
    crossSection = side;
    threadStrength = strength;
    threadColor = pigment;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  varying float crossSection;
  varying float threadStrength;
  varying vec3 threadColor;
  void main() {
    float core = exp(-crossSection * crossSection * 14.0);
    float halo = exp(-crossSection * crossSection * 2.5);
    gl_FragColor = vec4(threadColor, (core * .75 + halo * .3) * threadStrength);
  }
`;

export function MeetThreads({ fish, threads }: {
  fish: RefObject<Map<string, Ends>>;
  threads: RefObject<Map<string, Thread>>;
}) {
  const field = useMemo(() => {
    const geometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array(MAX_THREADS * VERTS * 3), 3).setUsage(DynamicDrawUsage);
    const strength = new BufferAttribute(new Float32Array(MAX_THREADS * VERTS), 1).setUsage(DynamicDrawUsage);
    const pigment = new BufferAttribute(new Float32Array(MAX_THREADS * VERTS * 3), 3).setUsage(DynamicDrawUsage);
    const side = new Float32Array(MAX_THREADS * VERTS);
    const index: number[] = [];
    for (let t = 0; t < MAX_THREADS; t++) {
      for (let i = 0; i <= SEGMENTS; i++) {
        side[(t * VERTS) + i * 2] = -1;
        side[(t * VERTS) + i * 2 + 1] = 1;
        if (i < SEGMENTS) {
          const v = t * VERTS + i * 2;
          index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        }
      }
    }
    geometry.setAttribute("position", position);
    geometry.setAttribute("strength", strength);
    geometry.setAttribute("pigment", pigment);
    geometry.setAttribute("side", new BufferAttribute(side, 1));
    geometry.setIndex(index);
    return { geometry, position, strength, pigment, from: new Color(), to: new Color(), mix: new Color() };
  }, []);

  useFrame(({ clock }, delta) => {
    const now = performance.now();
    const dt = Math.min(delta, 0.1);
    const time = clock.elapsedTime;
    const positions = field.position.array as Float32Array;
    const strengths = field.strength.array as Float32Array;
    const pigments = field.pigment.array as Float32Array;
    strengths.fill(0);
    let t = 0;
    for (const [key, thread] of threads.current) {
      if (t >= MAX_THREADS) break;
      const a = fish.current.get(thread.a);
      const b = fish.current.get(thread.b);
      if (!a || !b) continue;
      // Close enough to show: eased in quickly, out slowly; coming back into range glows like a meeting.
      const apart = Math.hypot(b.x - a.x, b.y - a.y, (b.depth - a.depth) * 0.65);
      const want = 1 - MathUtils.smoothstep(apart, SHOW_D, HIDE_D);
      const seen = thread.seen ?? 0;
      thread.seen = want > seen ? Math.min(want, seen + dt / RISE_S) : Math.max(want, seen - dt / FALL_S);
      const showing = want > 0.5;
      if (showing && thread.showing === false) thread.met = now;
      thread.showing = showing;
      if (thread.seen < 0.005) continue;
      const ax = a.x - STAGE_W / 2, ay = STAGE_H / 2 - a.y, az = -a.depth;
      const bx = b.x - STAGE_W / 2, by = STAGE_H / 2 - b.y, bz = -b.depth;
      const length = Math.hypot(bx - ax, by - ay);
      // A slow sway of its own (from the pair's key), and a sag under the middle.
      let seed = 0;
      for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
      const sway = Math.sin(time * 0.6 + seed) * 0.5 + 0.5;
      const sag = length * SAG * (0.6 + 0.4 * sway);
      const cx = (ax + bx) / 2 + Math.sin(time * 0.43 + seed * 1.7) * length * 0.04;
      const cy = (ay + by) / 2 - sag;
      const cz = (az + bz) / 2;
      const fade = thread.seen;
      const glow = GLOW * Math.exp(-(now - thread.met) / 1000 / GLOW_S);
      bettaBodyColor(a.genome.hue, a.genome.saturation, field.from).convertLinearToSRGB().lerp(WHITE, LIGHTEN);
      bettaBodyColor(b.genome.hue, b.genome.saturation, field.to).convertLinearToSRGB().lerp(WHITE, LIGHTEN);
      for (let i = 0; i <= SEGMENTS; i++) {
        const u = i / SEGMENTS;
        const w = 1 - u;
        // A quadratic curve through the sagging middle, and its direction for the ribbon's width.
        const x = w * w * ax + 2 * w * u * cx + u * u * bx;
        const y = w * w * ay + 2 * w * u * cy + u * u * by;
        const z = w * w * az + 2 * w * u * cz + u * u * bz;
        const dx = 2 * w * (cx - ax) + 2 * u * (bx - cx);
        const dy = 2 * w * (cy - ay) + 2 * u * (by - cy);
        const d = Math.hypot(dx, dy) || 1;
        const nx = (-dy / d) * HALF_WIDTH;
        const ny = (dx / d) * HALF_WIDTH;
        // Fainter where it meets each fish, so it seems to come from them rather than stab them.
        const ends = Math.min(1, Math.min(u, w) * 8);
        const shimmer = 0.85 + 0.15 * Math.sin(time * 2.2 + u * 9 + seed);
        const s = (BASE + glow) * fade * ends * shimmer;
        field.mix.copy(field.from).lerp(field.to, u);
        for (let k = 0; k < 2; k++) {
          const v = t * VERTS + i * 2 + k;
          const sign = k === 0 ? -1 : 1;
          positions[v * 3] = x + nx * sign;
          positions[v * 3 + 1] = y + ny * sign;
          positions[v * 3 + 2] = z;
          strengths[v] = s;
          pigments[v * 3] = field.mix.r;
          pigments[v * 3 + 1] = field.mix.g;
          pigments[v * 3 + 2] = field.mix.b;
        }
      }
      t++;
    }
    field.position.needsUpdate = true;
    field.strength.needsUpdate = true;
    field.pigment.needsUpdate = true;
  });

  return (
    <mesh geometry={field.geometry} frustumCulled={false} renderOrder={3}>
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} side={DoubleSide}
        transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
    </mesh>
  );
}

const WHITE = new Color(1, 1, 1);
