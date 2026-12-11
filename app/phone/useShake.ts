"use client";

// Shaking the phone, as a push on the glass (Cell, Helper): one push for each
// jolt past SHAKE_MS², no more often than every SHAKE_GAP_MS. Reads the motion
// sensor the start screen was granted (motion.ts); where there is none,
// nothing happens and the taps still work.

import { useEffect, useRef } from "react";

/** Acceleration (m/s², gravity left out) that counts as a shake, and the least time between two. */
const SHAKE_MS2 = 15;
const SHAKE_GAP_MS = 250;
const GRAVITY = 9.81;

export function useShake(onShake: () => void, enabled: boolean) {
  const latest = useRef(onShake);
  useEffect(() => {
    latest.current = onShake;
  });
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.acceleration;
      let jolt: number;
      if (a && a.x !== null && a.y !== null && a.z !== null) {
        jolt = Math.hypot(a.x, a.y, a.z);
      } else {
        const g = event.accelerationIncludingGravity;
        if (!g || g.x === null || g.y === null || g.z === null) return;
        jolt = Math.abs(Math.hypot(g.x, g.y, g.z) - GRAVITY);
      }
      const now = performance.now();
      if (jolt < SHAKE_MS2 || now - last < SHAKE_GAP_MS) return;
      last = now;
      latest.current();
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [enabled]);
}
