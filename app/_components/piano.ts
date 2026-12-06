"use client";

// A real piano on the projection: Salamander Grand Piano samples (Alexander Holm, CC-BY 3.0, via
// tonejs.github.io/audio/salamander), C3–A5 in public/audio/piano, played by a
// Tone.js Sampler that fills the notes in between.
//
// Slow single notes, one at a time ("dung… ding…"), that never leave a gap:
// a note about every three seconds, each ringing on into the next, over four
// chords that turn slowly (Dmaj9, Bm7, Gmaj7, Asus2), a soft low note held
// under each; now and then two notes together. Bars are scheduled a little
// ahead on the audio clock, so the timing holds even when the page is busy.
// It plays on underneath once started; `setPianoLevel` fades it in and out
// (Screen.tsx decides when), so it always comes back mid-phrase, never cold.

import type * as ToneModule from "tone";
import { audioContext } from "./sound";
import { loadTone } from "./tone";

/** One note (s), four to a chord. */
const STEP = 3;
const BAR = STEP * 4;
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

let piano: Promise<{ Tone: typeof ToneModule; sampler: ToneModule.Sampler; level: ToneModule.Gain }> | null = null;
/** Where the fade is headed (0 silent, 1 full), so a level set before the samples are in still holds. */
let wanted = { level: 0, seconds: 0 };

/** What the piano is doing, for the phone's audio check (`?debug=audio`). */
export const pianoStatus = { stage: "idle" as "idle" | "loading" | "ready" | "failed", bars: 0, error: "" };

function load() {
  if (!piano) pianoStatus.stage = "loading";
  piano ??= loadTone().then(async (Tone) => {
    const level = new Tone.Gain(wanted.level).toDestination();
    const reverb = new Tone.Reverb({ decay: 5, preDelay: 0.02, wet: 0.32 }).connect(level);
    await reverb.ready;
    const sampler = new Tone.Sampler({
      urls: {
        C3: "C3.mp3", "D#3": "Ds3.mp3", "F#3": "Fs3.mp3", A3: "A3.mp3",
        C4: "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3", A4: "A4.mp3",
        C5: "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3", A5: "A5.mp3",
      },
      baseUrl: "/audio/piano/",
      release: 3,
      volume: -30,
    }).connect(reverb);
    await Tone.loaded();
    pianoStatus.stage = "ready";
    return { Tone, sampler, level };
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

let playing: ReturnType<typeof setInterval> | null = null;

/** Starts the piano (once; again only after stopPiano); it plays on until stopPiano. */
export function startPiano() {
  if (playing) return;
  let bar = 0;
  /** Audio-clock time the next bar starts; null until the samples are in. */
  let nextAt: number | null = null;
  playing = setInterval(() => {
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

/** Fades the piano to full (`on`) or to silence over `seconds`; it keeps playing underneath. */
export function setPianoLevel(on: boolean, seconds: number) {
  wanted = { level: on ? 1 : 0, seconds };
  void piano?.then(({ Tone, level }) => {
    const now = Tone.now();
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(level.gain.value, now);
    level.gain.linearRampToValueAtTime(wanted.level, now + Math.max(0.05, wanted.seconds));
  }).catch(() => {});
}

/** Stops scheduling; the notes already sounding ring out. */
export function stopPiano() {
  if (!playing) return;
  clearInterval(playing);
  playing = null;
}

let lastNote = -1;

function playBar(sampler: ToneModule.Sampler, bar: number, at: number) {
  const chord = CHORDS[bar % CHORDS.length];
  // The chord's low note, soft, held under the whole bar and a little past it.
  sampler.triggerAttackRelease(chord.bass, BAR * 1.2, at, 0.3);
  // Four single notes from the chord's upper half, never the same one twice running,
  // each ringing on into the next; a touch of loose timing, and now and then two at once.
  const upper = chord.notes.slice(2);
  for (let step = 0; step < 4; step++) {
    let pick = Math.floor(Math.random() * upper.length);
    if (pick === lastNote) pick = (pick + 1 + Math.floor(Math.random() * (upper.length - 1))) % upper.length;
    lastNote = pick;
    const when = at + step * STEP + (Math.random() - 0.5) * 0.25;
    sampler.triggerAttackRelease(upper[pick], STEP * 2.4, when, 0.42 + Math.random() * 0.18);
    if (Math.random() < 0.22) {
      const with2 = chord.notes[Math.max(0, pick)];
      sampler.triggerAttackRelease(with2, STEP * 2, when + 0.05, 0.3 + Math.random() * 0.1);
    }
  }
}

/** The audio check's test: one loud chord now, whatever else is going on. */
export function testPiano() {
  void load().then(({ Tone, sampler, level }) => {
    level.gain.setValueAtTime(1, Tone.now());
    sampler.triggerAttackRelease(["D4", "F#4", "A4"], 1.5, Tone.now(), 1);
  }).catch(() => {});
}
