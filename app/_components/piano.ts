"use client";

// A real piano on the phone, from "surf through the app!" to the card, that
// never stops: Salamander Grand Piano samples (Alexander Holm, CC-BY 3.0, via
// tonejs.github.io/audio/salamander), C3–A5 in public/audio/piano, played by a
// Tone.js Sampler that fills the notes in between.
//
// A slow, calm piece in D major that keeps flowing: four chords round and round
// (Dmaj9, Bm7, Gmaj7, Asus2), each a bar with a low note held under it and an
// arpeggio of eighth notes over it, rising and falling in one of a few shapes,
// now and then a note on top. The notes ring long and overlap, so there is no
// gap between them. Bars are scheduled a little ahead on the audio clock, so
// the timing holds even when the page is busy.

import type * as ToneModule from "tone";
import { audioContext } from "./sound";
import { loadTone } from "./tone";

/** One eighth note (s): about 50 beats a minute, eight to a bar. */
const STEP = 0.6;
const BAR = STEP * 8;
/** Schedule each bar this far ahead of the clock (s), checking this often (ms). */
const AHEAD = 1.5;
const CHECK_MS = 250;

/** Each chord: its low note, and the notes the arpeggio walks (low to high). */
const CHORDS: { bass: string; notes: string[] }[] = [
  { bass: "D3", notes: ["A3", "D4", "E4", "F#4", "A4", "C#5"] }, // Dmaj9
  { bass: "B2", notes: ["F#3", "B3", "D4", "F#4", "A4", "D5"] }, // Bm7
  { bass: "G2", notes: ["D3", "G3", "B3", "D4", "F#4", "B4"] }, // Gmaj7
  { bass: "A2", notes: ["E3", "A3", "B3", "E4", "A4", "C#5"] }, // Asus2
];
/** Arpeggio shapes: indexes into the chord's notes, one per eighth. */
const SHAPES = [
  [0, 1, 2, 3, 4, 3, 2, 1],
  [0, 2, 4, 5, 4, 2, 3, 1],
  [1, 3, 4, 5, 3, 4, 2, 3],
  [0, 1, 3, 4, 5, 4, 3, 2],
];
/** Melody notes that sit well over every chord (D major pentatonic, high). */
const TOP = ["F#5", "E5", "D5", "A4", "B4"];

let piano: Promise<{ Tone: typeof ToneModule; sampler: ToneModule.Sampler }> | null = null;

/** What the piano is doing, for the phone's audio check (`?debug=audio`). */
export const pianoStatus = { stage: "idle" as "idle" | "loading" | "ready" | "failed", bars: 0, error: "" };

function load() {
  if (!piano) pianoStatus.stage = "loading";
  piano ??= loadTone().then(async (Tone) => {
    const reverb = new Tone.Reverb({ decay: 5, preDelay: 0.02, wet: 0.32 }).toDestination();
    await reverb.ready;
    const sampler = new Tone.Sampler({
      urls: {
        C3: "C3.mp3", "D#3": "Ds3.mp3", "F#3": "Fs3.mp3", A3: "A3.mp3",
        C4: "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3", A4: "A4.mp3",
        C5: "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3", A5: "A5.mp3",
      },
      baseUrl: "/audio/piano/",
      release: 2.4,
      volume: -15,
    }).connect(reverb);
    await Tone.loaded();
    pianoStatus.stage = "ready";
    return { Tone, sampler };
  });
  piano.catch((error) => {
    piano = null;
    pianoStatus.stage = "failed";
    pianoStatus.error = String(error);
  });
  return piano;
}

/** Start loading the samples early. */
export function preloadPiano() {
  void load().catch(() => {});
}

let playing = false;

/** Starts the piano, once; it then plays for as long as the page is open. */
export function startPiano() {
  if (playing) return;
  playing = true;
  let bar = 0;
  /** Audio-clock time the next bar starts; null until the samples are in. */
  let nextAt: number | null = null;
  setInterval(() => {
    const ctx = audioContext();
    // iOS can leave the context "interrupted" (a call, the lock screen): wake it and pick up from now.
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => {});
      nextAt = null;
      return;
    }
    void load().then(({ sampler }) => {
      const now = ctx.currentTime;
      if (nextAt === null || nextAt < now) nextAt = now + 0.3;
      while (nextAt < now + AHEAD) {
        playBar(sampler, bar++, nextAt);
        pianoStatus.bars = bar;
        nextAt += BAR;
      }
    }).catch((error) => console.warn("[betta] piano failed", error));
  }, CHECK_MS);
}

function playBar(sampler: ToneModule.Sampler, bar: number, at: number) {
  const chord = CHORDS[bar % CHORDS.length];
  // A slow breath across each round of four chords: a little louder in the middle.
  const swell = 0.85 + 0.15 * Math.sin((bar % CHORDS.length) / CHORDS.length * Math.PI);
  sampler.triggerAttackRelease(chord.bass, BAR * 1.1, at, 0.42 * swell);
  const shape = SHAPES[(bar + Math.floor(bar / CHORDS.length)) % SHAPES.length];
  shape.forEach((index, step) => {
    // A touch of human timing and weight; the first of each half-bar leans in a little.
    const lean = step % 4 === 0 ? 0.06 : 0;
    const when = at + step * STEP + (Math.random() - 0.5) * 0.03;
    sampler.triggerAttackRelease(chord.notes[index], STEP * 3, when, (0.24 + lean + Math.random() * 0.06) * swell);
  });
  // Now and then a note on top, held over the bar's second half.
  if (Math.random() < 0.45) {
    sampler.triggerAttackRelease(TOP[Math.floor(Math.random() * TOP.length)], BAR * 0.6, at + STEP * 4, 0.3 * swell);
  }
}

/** The audio check's test: one loud chord now, whatever else is going on. */
export function testPiano() {
  void load().then(({ Tone, sampler }) => {
    sampler.triggerAttackRelease(["D4", "F#4", "A4"], 1.5, Tone.now(), 1);
  }).catch(() => {});
}
