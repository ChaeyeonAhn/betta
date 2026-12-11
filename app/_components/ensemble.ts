"use client";

// The projection's music: four instruments on one slow chord progression
// (Dmaj9, Bm7, Gmaj7, Asus2, a bar each), on one clock, so they always agree.
// The screen fades each in and out by scene (Screen.tsx), so the room's music
// grows as the work goes on: the piano over the grid's pull back; strings join
// as the glass breaks; harp and a soft bass come in for the open tank.
//
//   piano    slow single notes, one about every three seconds, ringing into
//            each other, over a soft low note held under each chord
//   strings  a violin pad: three notes of the chord, swelling in slowly and held for the bar
//   harp     a light arpeggio up and down the chord, with rests
//   bass     the chord's low note an octave down, long, on the bar's first beat
//
// Samples (in public/audio): piano: Salamander Grand Piano (Alexander Holm,
// CC-BY 3.0); strings (violin), harp, bass (contrabass): nbrosowsky/tonejs-
// instruments (CC-BY 3.0; from VSO2). Tone.js Samplers fill in the notes
// between. Every instrument keeps playing underneath once started, so a fade
// in always comes in mid-phrase, never cold. Bars are scheduled a little ahead
// on the audio clock, so the timing holds even when the page is busy.

import type * as ToneModule from "tone";
import { audioContext } from "./sound";
import { loadTone } from "./tone";

/** One step (s), four to a bar. */
const STEP = 3;
const BAR = STEP * 4;
/** Schedule each bar this far ahead of the clock (s), checking this often (ms). */
const AHEAD = 1.5;
const CHECK_MS = 250;

type Chord = { bass: string; notes: string[] };
/** Each chord: its low note, and its notes low to high. */
const CHORDS: Chord[] = [
  { bass: "D3", notes: ["A3", "D4", "E4", "F#4", "A4", "C#5"] }, // Dmaj9
  { bass: "B2", notes: ["F#3", "B3", "D4", "F#4", "A4", "D5"] }, // Bm7
  { bass: "G2", notes: ["D3", "G3", "B3", "D4", "F#4", "B4"] }, // Gmaj7
  { bass: "A2", notes: ["E3", "A3", "B3", "E4", "A4", "C#5"] }, // Asus2
];

export type Voice = "piano" | "strings" | "harp" | "bass";
export const VOICES: readonly Voice[] = ["piano", "strings", "harp", "bass"];
export type Levels = Partial<Record<Voice, number>>;

/** "F#4" → "F#3" (octaves down). */
const octave = (note: string, by: number) => note.replace(/(-?\d+)$/, (n) => String(Number(n) + by));
const urls = (names: string[]) => Object.fromEntries(names.map((name) => [name.replace("s", "#"), `${name}.mp3`]));

type Instrument = {
  baseUrl: string;
  urls: Record<string, string>;
  volume: number;
  attack?: number;
  release: number;
  /** Low-pass (Hz), for warmth. */
  lowpass?: number;
  play: (sampler: ToneModule.Sampler, chord: Chord, bar: number, at: number) => void;
};

let lastNote = -1;

const INSTRUMENTS: Record<Voice, Instrument> = {
  piano: {
    baseUrl: "/audio/piano/",
    urls: urls(["C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5"]),
    volume: -30,
    release: 3,
    play(sampler, chord, _bar, at) {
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
        if (Math.random() < 0.22) sampler.triggerAttackRelease(chord.notes[pick], STEP * 2, when + 0.05, 0.3 + Math.random() * 0.1);
      }
    },
  },
  strings: {
    baseUrl: "/audio/strings/",
    urls: urls(["G3", "A3", "C4", "E4", "G4", "A4", "C5", "E5", "G5"]),
    volume: -31,
    attack: 2.6,
    release: 4,
    lowpass: 2400,
    play(sampler, chord, _bar, at) {
      // Three notes of the chord, all at or above the violin's G3, swelling in and held for the bar.
      for (const note of [chord.notes[1], chord.notes[2], chord.notes[4]]) {
        sampler.triggerAttackRelease(note, BAR * 1.05, at + Math.random() * 0.3, 0.32);
      }
    },
  },
  harp: {
    baseUrl: "/audio/harp/",
    urls: urls(["C3", "E3", "G3", "B3", "D4", "F4", "A4", "C5", "E5"]),
    volume: -29,
    release: 2.5,
    play(sampler, chord, _bar, at) {
      // Up the chord and back down, half a step apart, resting now and then.
      [0, 1, 2, 3, 4, 5, 4, 2].forEach((index, i) => {
        if (Math.random() < 0.28) return;
        sampler.triggerAttackRelease(chord.notes[index], STEP * 1.6, at + i * (STEP / 2) + 0.06 * Math.random(), 0.28 + Math.random() * 0.14);
      });
    },
  },
  bass: {
    baseUrl: "/audio/bass/",
    urls: urls(["G1", "As1", "C2", "D2", "E2", "Fs2", "A2"]),
    volume: -27,
    attack: 0.4,
    release: 3,
    lowpass: 900,
    play(sampler, chord, _bar, at) {
      const low = octave(chord.bass, -1);
      sampler.triggerAttackRelease(low, BAR * 0.55, at, 0.5);
      sampler.triggerAttackRelease(low, BAR * 0.45, at + STEP * 2, 0.32);
    },
  },
};

type Loaded = { sampler: ToneModule.Sampler; level: ToneModule.Gain };

/** What the music is doing, for the phone's audio check (`?debug=audio`). */
export const audioStatus = { stage: "idle" as "idle" | "loading" | "ready" | "failed", bars: 0, error: "" };

let shared: Promise<{ Tone: typeof ToneModule; reverb: ToneModule.Reverb }> | null = null;
const loading = new Map<Voice, Promise<Loaded>>();
/** Where each fade is headed (0 silent, 1 full), so a level set before the samples are in still holds. */
const wanted: Record<Voice, number> = { piano: 0, strings: 0, harp: 0, bass: 0 };

function room() {
  shared ??= loadTone().then(async (Tone) => {
    const reverb = new Tone.Reverb({ decay: 5, preDelay: 0.02, wet: 0.32 }).toDestination();
    await reverb.ready;
    return { Tone, reverb };
  });
  return shared;
}

/** One instrument, loaded on its own (the piano never waits for the strings). */
function load(voice: Voice): Promise<Loaded> {
  let promise = loading.get(voice);
  if (promise) return promise;
  const spec = INSTRUMENTS[voice];
  if (voice === "piano") audioStatus.stage = "loading";
  promise = room().then(({ Tone, reverb }) => new Promise<Loaded>((resolve, reject) => {
    const level = new Tone.Gain(wanted[voice]).connect(reverb);
    const filter = spec.lowpass ? new Tone.Filter(spec.lowpass, "lowpass").connect(level) : null;
    const sampler = new Tone.Sampler({
      urls: spec.urls,
      baseUrl: spec.baseUrl,
      attack: spec.attack ?? 0,
      release: spec.release,
      volume: spec.volume,
      onload: () => {
        if (voice === "piano") audioStatus.stage = "ready";
        resolve({ sampler, level });
      },
      onerror: reject,
    });
    sampler.connect(filter ?? level);
  }));
  promise.catch((error) => {
    loading.delete(voice);
    if (voice === "piano") {
      audioStatus.stage = "failed";
      audioStatus.error = String(error);
    }
  });
  loading.set(voice, promise);
  return promise;
}

/** Start loading every instrument early. */
export function preloadEnsemble() {
  for (const voice of VOICES) void load(voice).catch(() => {});
}

/** Fades each named voice to its level (0 … 1) over `seconds`; the rest keep theirs. They keep playing underneath. */
export function setLevels(levels: Levels, seconds: number) {
  for (const voice of VOICES) {
    const target = levels[voice];
    if (target === undefined) continue;
    wanted[voice] = target;
    void load(voice).then(({ level }) => {
      const now = level.context.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setValueAtTime(level.gain.value, now);
      level.gain.linearRampToValueAtTime(target, now + Math.max(0.05, seconds));
    }).catch(() => {});
  }
}

let playing: ReturnType<typeof setInterval> | null = null;

/** Starts the music (once; again only after stopEnsemble); it plays on until stopEnsemble. */
export function startEnsemble() {
  if (playing) return;
  let bar = 0;
  /** Audio-clock time the next bar starts; null until the piano is in. */
  let nextAt: number | null = null;
  playing = setInterval(() => {
    const ctx = audioContext();
    // iOS can leave the context "interrupted" (a call, the lock screen): wake it and pick up from now.
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => {});
      nextAt = null;
      return;
    }
    // The clock follows the piano; each other instrument joins the bars once its samples are in.
    void load("piano").then(() => {
      const now = ctx.currentTime;
      if (nextAt === null || nextAt < now) nextAt = now + 0.3;
      while (nextAt < now + AHEAD) {
        const chord = CHORDS[bar % CHORDS.length];
        for (const voice of VOICES) {
          const at = nextAt;
          const which = bar;
          const ready = loading.get(voice);
          void ready?.then(({ sampler }) => {
            if (sampler.loaded) INSTRUMENTS[voice].play(sampler, chord, which, at);
          }).catch(() => {});
        }
        bar++;
        audioStatus.bars = bar;
        nextAt += BAR;
      }
    }).catch((error) => console.warn("[betta] music failed", error));
  }, CHECK_MS);
}

/** Stops scheduling; the notes already sounding ring out. */
export function stopEnsemble() {
  if (!playing) return;
  clearInterval(playing);
  playing = null;
}

/** The audio check's test: one loud piano chord now, whatever else is going on. */
export function testPiano() {
  void load("piano").then(({ sampler, level }) => {
    const now = level.context.currentTime;
    level.gain.setValueAtTime(1, now);
    sampler.triggerAttackRelease(["D4", "F#4", "A4"], 1.5, now, 1);
  }).catch(() => {});
}
