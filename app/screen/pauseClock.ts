"use client";

// Freezes the projection for filming (admin `pause`, F on the screen), and lets
// it go on from the very same frame. The scenes keep their own clocks, so rather
// than teach each one, the page's clocks themselves stand still:
//
// - requestAnimationFrame: callbacks wait until resume, so nothing draws and the
//   canvases keep their last frame; the timestamps they get skip the pause.
// - performance.now (three's Clock, useFrame, the scenes' own timing): stands still
//   while paused, and skips the pause after.
// - setTimeout / setInterval: wait out the pause, then fire as late as they were due.
// - CSS animations and transitions: paused where they are (and any that start
//   while paused, by the screen's [data-frozen] rule).
//
// Date.now is left alone: the server moves every session time on by the pause
// (server/index.ts setPaused), so wall-clock maths lands where it was. The socket
// keeps the browser's own timers (useBetta: useNativeTimers), so it never waits.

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
  if (pausedAt === null) schedule(id, frame);
  return id;
}

function schedule(id: number, frame: { run: FrameRequestCallback; native: number | null }) {
  frame.native = native!.raf((at) => {
    frames.delete(id);
    frame.run(at - skipped);
  });
}

/** Once, on the screen page only, after every module has loaded (so the socket kept the browser's timers). */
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
  if (on) {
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
