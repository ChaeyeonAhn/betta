"use client";

// Synthesised one-shots for the grid's wake-up (Tone.js, on the page's shared
// AudioContext from sound.ts, so the same gesture unlocks both):
//
//   chime    one typed letter of the subtitle: a soft, low bell through a low-pass, a lower, longer one to end the line
//   crack    a hairline crack in a glass
//   shatter  a glass giving way
//   creak    a cell straining as its visitor looks around
//
// Tone is loaded on first use, so it stays out of the server render and the first paint.

import type * as ToneModule from "tone";
import { audioContext } from "./sound";

type Kit = {
  Tone: typeof ToneModule;
  bell: ToneModule.PolySynth;
  tick: ToneModule.MetalSynth;
  burst: ToneModule.NoiseSynth;
  strain: ToneModule.MonoSynth;
};

let kit: Promise<Kit> | null = null;

function load() {
  kit ??= import("tone").then(async (Tone) => {
    Tone.setContext(audioContext());
    const reverb = new Tone.Reverb({ decay: 3.2, preDelay: 0.01, wet: 0.3 }).toDestination();
    await reverb.ready;
    // Low-passed so the letters are a muffled "dung", not a bright "ding".
    const muffle = new Tone.Filter({ type: "lowpass", frequency: 1300, Q: 0.6, rolloff: -24 }).connect(reverb);
    const bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 1.6,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.9 },
      modulationEnvelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.2 },
      volume: -15,
    }).connect(muffle);
    bell.maxPolyphony = 32;
    const tick = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.07, release: 0.04 },
      harmonicity: 5.1,
      modulationIndex: 22,
      resonance: 5200,
      octaves: 1.1,
      volume: -26,
    }).connect(reverb);
    const burst = new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.002, decay: 0.55, sustain: 0 },
      volume: -24,
    }).connect(new Tone.Filter(2600, "highpass").connect(reverb));
    const strain = new Tone.MonoSynth({
      oscillator: { type: "sawtooth" },
      filter: { type: "bandpass", Q: 9, rolloff: -24 },
      envelope: { attack: 0.05, decay: 0.3, sustain: 0.15, release: 0.3 },
      filterEnvelope: { attack: 0.04, decay: 0.32, sustain: 0.3, baseFrequency: 240, octaves: 1.1 },
      volume: -32,
    }).connect(reverb);
    return { Tone, bell, tick, burst, strain };
  });
  kit.catch(() => { kit = null; });
  return kit;
}

/** Plays only once audio runs; a locked context drops the sound instead of queueing it. */
function play(sound: (kit: Kit, now: number) => void) {
  if (audioContext().state !== "running") return;
  load().then((k) => sound(k, k.Tone.now())).catch(() => {});
}

/** Start loading early (before the first letter is typed). */
export function preloadChimes() {
  void load().catch(() => {});
}

// A pentatonic run around the middle of the keyboard, so it reads as a bell and not a melody.
const LETTER_NOTES = ["C4", "D4", "E4", "G4", "A4", "C5"];

/** One typed letter. `index` picks the note, so the same line always rings the same way. */
export function chime(index: number, last = false) {
  play(({ bell }, now) => {
    if (last) {
      bell.triggerAttackRelease("G3", 1.4, now, 0.7);
      return;
    }
    const note = LETTER_NOTES[(index * 7 + (index >> 2)) % LETTER_NOTES.length];
    bell.triggerAttackRelease(note, 0.12, now, 0.35 + ((index * 37) % 10) / 30);
  });
}

export function crack() {
  play(({ tick }, now) => {
    tick.triggerAttackRelease(380 + Math.random() * 160, 0.05, now, 0.8);
  });
}

export function shatter() {
  play(({ tick, burst }, now) => {
    burst.triggerAttackRelease(0.5, now, 0.9);
    for (let i = 0; i < 6; i++) {
      tick.triggerAttackRelease(420 + Math.random() * 380, 0.04, now + i * 0.045 + Math.random() * 0.02, 1 - i * 0.12);
    }
  });
}

/** `strength` 0–1: how hard the visitor turned. */
export function creak(strength = 0.5) {
  play(({ strain }, now) => {
    const from = 95 + Math.random() * 40;
    strain.triggerAttackRelease(from, 0.22 + strength * 0.2, now, 0.3 + strength * 0.5);
    strain.frequency.linearRampTo(from * 0.82, 0.35, now + 0.02);
  });
}
