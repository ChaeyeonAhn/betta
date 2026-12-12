"use client";

// Tone.js, loaded once per page on the shared AudioContext (sound.ts), for the
// chimes and the piano alike. Calling Tone.setContext twice would give each a
// context of its own over the same AudioContext, which Safari doesn't always
// play nicely with. The room's volume reaches Tone through its destination,
// which ends in the page's limiter (sound.ts) rather than the speakers.

import type * as ToneModule from "tone";
import { audioContext, limiter, onMasterVolume } from "./sound";

let tone: Promise<typeof ToneModule> | null = null;

export function loadTone(): Promise<typeof ToneModule> {
  tone ??= import("tone").then((Tone) => {
    Tone.setContext(audioContext());
    const destination = Tone.getDestination();
    destination.output.disconnect();
    destination.output.connect(limiter());
    onMasterVolume((volume) => { Tone.getDestination().volume.value = volume > 0 ? Tone.gainToDb(volume) : -Infinity; });
    return Tone;
  });
  tone.catch(() => { tone = null; });
  return tone;
}
