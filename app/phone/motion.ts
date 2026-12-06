"use client";

// iOS reports the motion sensor only after a tap grants it, and a listener
// added before that grant can stay silent until a reload. The start screen
// (StartGate) asks in its tap, before any page that listens mounts.

type Orientation = { requestPermission?: () => Promise<string> };

/** Must run inside a tap. Resolves once answered (or at once where nothing needs asking). */
export function requestMotion(): Promise<void> {
  const ask = (window.DeviceOrientationEvent as unknown as Orientation | undefined)?.requestPermission;
  if (!ask) return Promise.resolve();
  return ask().then(() => {}, () => {});
}
