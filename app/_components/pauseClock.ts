"use client";

// Freezes the projection and every phone for filming (admin `pause`, F on the
// screen), and lets them go on from the very same frame. The scenes keep their own
// clocks, so rather than teach each one, the page's clocks themselves stand still:
//
// - requestAnimationFrame: callbacks wait until resume, so nothing draws and the
//   canvases keep their last frame; the timestamps they get skip the pause.
// - performance.now (three's Clock, useFrame, the scenes' own timing): stands still
//   while paused, and skips the pause after.
// - setTimeout / setInterval: wait out the pause, then fire as late as they were due.
// - CSS animations and transitions: paused where they are (and any that start
//   while paused, by the html[data-frozen] rule in globals.css).
//
// A scene started over while paused (admin `scene`) draws for a moment on the
// frozen clock (drawFrozen), so its first frame shows, not the last one of before.
//
// Date.now is left alone: the server moves every session time on by the pause
// (server/index.ts setPaused), so wall-clock maths lands where it was. The socket
// keeps the browser's own timers (useBetta: useNativeTimers), so it never waits.

import { useEffect } from "react";
import type { SessionState } from "@/lib/protocol";
import { holdAudio } from "./sound";

type Timer = { due: number; every: number | null; run: () => void; native: number | null };

const native = typeof window === "undefined" ? null : {
  now: performance.now.bind(performance),
  raf: window.requestAnimationFrame.bind(window),
  caf: window.cancelAnimationFrame.bind(window),
  setTimeout: window.setTimeout.bind(window),
  clearTimeout: window.clearTimeout.bind(window),
  setInterval: window.setInterval.bind(window),
  clearInterval: window.clearInterval.bind(window),
};

let installed = false;
let pausedAt: number | null = null;
/** Native ms until which frames still draw while paused (drawFrozen). */
let drawUntil = 0;
/** While drawing frozen, one-off timers this short still run (DOM measuring, debounces). */
const DRAW_TIMER_MS = 100;
/** Real ms spent paused so far: the page's clock is the real one minus this. */
let skipped = 0;
const clock = () => (pausedAt ?? native!.now()) - skipped;

/** Ids far above the browser's own, so clearing one handed out before install still reaches the browser. */
let nextId = 1e9;
const frames = new Map<number, { run: FrameRequestCallback; native: number | null }>();
const timers = new Map<number, Timer>();
let pausedAnimations: Animation[] = [];

function arm(id: number, timer: Timer) {
  timer.native = native!.setTimeout(() => {
    timer.native = null;
    if (pausedAt !== null) return; // re-armed on resume
    const late = timer.due - clock();
    if (late > 1) return arm(id, timer);
    if (timer.every === null) timers.delete(id);
    else {
      timer.due = clock() + timer.every;
      arm(id, timer);
    }
    timer.run();
  }, Math.max(0, timer.due - clock()));
}

function addTimer(handler: TimerHandler, ms: number | undefined, args: unknown[], every: boolean) {
  if (typeof handler !== "function") return (every ? native!.setInterval : native!.setTimeout)(handler, ms, ...args);
  const delay = Math.max(0, Number(ms) || 0);
  const id = nextId++;
  // Drawing on the frozen clock (drawFrozen): a short one-off (a canvas measuring itself, a debounce)
  // is part of getting the first frame up, so it runs; anything longer belongs to the scene's time and waits.
  if (pausedAt !== null && native!.now() < drawUntil && !every && delay <= DRAW_TIMER_MS) {
    const timer: Timer = { due: clock(), every: null, run: () => handler(...args), native: null };
    timers.set(id, timer);
    timer.native = native!.setTimeout(() => {
      timers.delete(id);
      timer.run();
    }, delay);
    return id;
  }
  const timer: Timer = { due: clock() + delay, every: every ? Math.max(4, delay) : null, run: () => handler(...args), native: null };
  timers.set(id, timer);
  if (pausedAt === null) arm(id, timer);
  return id;
}

function clearTimer(id: number | undefined) {
  const timer = id === undefined ? undefined : timers.get(id);
  if (!timer) {
    native!.clearTimeout(id);
    return;
  }
  if (timer.native !== null) native!.clearTimeout(timer.native);
  timers.delete(id!);
}

function requestFrame(run: FrameRequestCallback) {
  const id = nextId++;
  const frame = { run, native: null as number | null };
  frames.set(id, frame);
  if (pausedAt === null || native!.now() < drawUntil) schedule(id, frame);
  return id;
}

function schedule(id: number, frame: { run: FrameRequestCallback; native: number | null }) {
  frame.native = native!.raf((at) => {
    frames.delete(id);
    frame.run(pausedAt === null ? at - skipped : clock());
  });
}

/** Once per page (the screen, a phone), after every module has loaded (so the socket kept the browser's timers). */
export function installPauseClock() {
  if (installed || !native) return;
  installed = true;
  performance.now = clock;
  window.requestAnimationFrame = requestFrame;
  window.cancelAnimationFrame = (id) => {
    const frame = frames.get(id);
    if (!frame) return native.caf(id);
    if (frame.native !== null) native.caf(frame.native);
    frames.delete(id);
  };
  window.setTimeout = ((handler: TimerHandler, ms?: number, ...args: unknown[]) => addTimer(handler, ms, args, false)) as typeof window.setTimeout;
  window.setInterval = ((handler: TimerHandler, ms?: number, ...args: unknown[]) => addTimer(handler, ms, args, true)) as typeof window.setInterval;
  window.clearTimeout = clearTimer as typeof window.clearTimeout;
  window.clearInterval = clearTimer as typeof window.clearInterval;
}

export function setPageFrozen(on: boolean) {
  if (!native || !installed || on === (pausedAt !== null)) return;
  document.documentElement.toggleAttribute("data-frozen", on);
  if (on) {
    drawUntil = 0;
    pausedAt = native.now();
    for (const frame of frames.values()) {
      if (frame.native !== null) native.caf(frame.native);
      frame.native = null;
    }
    for (const timer of timers.values()) {
      if (timer.native !== null) native.clearTimeout(timer.native);
      timer.native = null;
    }
    pausedAnimations = document.getAnimations().filter((animation) => animation.playState === "running");
    for (const animation of pausedAnimations) animation.pause();
  } else {
    skipped += native.now() - pausedAt!;
    pausedAt = null;
    for (const animation of pausedAnimations) animation.play();
    pausedAnimations = [];
    for (const [id, timer] of timers) if (timer.native === null) arm(id, timer);
    for (const [id, frame] of frames) if (frame.native === null) schedule(id, frame);
  }
}

/**
 * While paused, let the page draw for `ms` without its clock moving: a scene just
 * started over shows its first frame (its canvases mounting, their first renders)
 * instead of the last frame before it. Timers (but the briefest, DRAW_TIMER_MS) and
 * CSS animations still wait.
 */
export function drawFrozen(ms: number) {
  if (!native || !installed || pausedAt === null) return;
  drawUntil = native.now() + ms;
  for (const [id, frame] of frames) if (frame.native === null) schedule(id, frame);
}

/** How long a scene started over while paused draws on the frozen clock: long enough for its canvases to mount and render. */
const FROZEN_DRAW_MS = 1500;

/**
 * The room's pause on this page (the screen, a phone): while the server says it is
 * paused, the page's clocks and its sound stand still with everyone else's, and a
 * scene started over meanwhile (`take`) shows its first frame, waiting for the resume.
 */
export function useRoomPause(state: SessionState | null) {
  const paused = state?.pausedAt != null;
  useEffect(installPauseClock, []);
  useEffect(() => {
    setPageFrozen(paused);
    holdAudio(paused);
  }, [paused]);
  const take = state?.take;
  useEffect(() => {
    if (paused) drawFrozen(FROZEN_DRAW_MS);
    // Only a new take: the pause itself must not draw on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [take]);
  return paused;
}
