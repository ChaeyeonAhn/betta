"use client";

import { useLoop } from "@/app/_components/useLoop";

// 09-glass-tank: a 90s seamless loop rendered offline with Tone.js.
const SRC = "/audio/ambient/09-glass-tank.mp3";

/** The tank's hum under the projection (every stage but the open tank), fading in and out with `playing`. */
export function useAmbience(playing: boolean) {
  // Fades out over the grid's fade over the open tank (2.2s).
  useLoop(SRC, playing, { seconds: 90, volume: 0.6, fadeIn: 4, fadeOut: 2.2 });
}
