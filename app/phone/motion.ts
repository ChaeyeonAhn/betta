"use client";

// iOS reports the motion sensor only after a tap grants it, and a listener
// added before that grant can stay silent until a reload. The start screen
// (StartGate) asks in its tap, before any page that listens mounts.

type Orientation = { requestPermission?: () => Promise<string> };

let asked = false;

/** Must run inside a tap. Resolves once answered (or at once where nothing needs asking). Orientation (looking around) and motion (shaking). */
export function requestMotion(): Promise<void> {
  asked = true;
  const ask = (api: Orientation | undefined) => api?.requestPermission?.().then(() => {}, () => {}) ?? Promise.resolve();
  return Promise.all([
    ask(window.DeviceOrientationEvent as unknown as Orientation | undefined),
    ask(window.DeviceMotionEvent as unknown as Orientation | undefined),
  ]).then(() => {});
}

/**
 * True once the start screen has asked. After that a silent sensor is not
 * waiting for a tap (iOS over plain http, or access refused), so the pages
 * show their own icon (turn, tilt) instead of a tap, and dragging still works.
 */
export const motionAsked = () => asked;
