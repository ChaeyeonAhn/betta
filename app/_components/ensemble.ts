"use client";

// The projection's music: four instruments on one slow chord progression
// (Dmaj9, Bm7, Gmaj7, Asus2, a bar each), on one clock, so they always agree.
// The screen fades each in and out by scene (Screen.tsx), so the room's music
// grows as the work goes on: the piano over the grid's pull back; strings join
// as the glass breaks; harp and bass come in with the open tank, which
// is the whole ensemble at its fullest (setGrand): a longer, moving
// progression, the strings doubled at the octave, the bass and strings up front.
//
//   piano    phrases stepping up or down the chord, sparse and calm (a note
//            every couple of seconds, a little slower in the open tank), in uneven
//            rhythm cells (pairs, dotted pairs, quick runs of three, long notes,
//            rests), now and then a low chord note under them or two at once,
//            over a soft low note held under each chord
//   strings  a violin pad (two low notes of the chord, held for the bar) under a
//            slow line on top that moves every half bar to a near chord note,
//            never more than a fifth, so it sings without wandering
//   harp     a light arpeggio up and down the chord, with rests
//   bass     the chord's low note an octave down, long, on the bar's first beat
//
// Samples (in public/audio): piano: Salamander Grand Piano (Alexander Holm,
// CC-BY 3.0); strings (violin), harp, bass (contrabass): nbrosowsky/tonejs-
// instruments (CC-BY 3.0; from VSO2). Tone.js Samplers fill in the notes
// between. Every instrument keeps playing underneath once started, so a fade
// in always comes in mid-phrase, never cold. Bars are scheduled a little ahead
// on the audio clock, so the timing holds even when the page is busy.
//
// Each instrument plays through one of two lanes (two Samplers on the same
// samples): a change of progression (setGrand) starts its first bar at once
// on the other lane and fades the old one out, and with it the old bar's notes
// already scheduled, so the two progressions never clash.

import type * as ToneModule from "tone";
import { audioContext, audioHeld } from "./sound";
import { loadTone } from "./tone";

/** One step (s), four to a bar. */
const STEP = 3;
const BAR = STEP * 4;
/** The open tank's first bar: the strings come in this long after the bass (s), with this short a swell. */
const OPEN_STRINGS_AFTER = 1;
const OPEN_STRINGS_ATTACK = 0.5;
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
/** The open tank's progression: the bass stepping down, then home by way of the IV and V. */
const GRAND: Chord[] = [
  { bass: "D3", notes: ["A3", "D4", "E4", "F#4", "A4", "C#5"] }, // Dmaj9
  { bass: "C#3", notes: ["E3", "A3", "C#4", "E4", "A4", "B4"] }, // Aadd9/C#
  { bass: "B2", notes: ["F#3", "B3", "D4", "F#4", "A4", "D5"] }, // Bm7
  { bass: "F#2", notes: ["A3", "D4", "F#4", "A4", "D5", "E5"] }, // Dadd9/F#
  { bass: "G2", notes: ["D3", "G3", "B3", "D4", "F#4", "B4"] }, // Gmaj7
  { bass: "E2", notes: ["G3", "B3", "D4", "E4", "G4", "B4"] }, // Em7
  { bass: "G2", notes: ["D3", "G3", "B3", "E4", "A4", "B4"] }, // G6/9
  { bass: "A2", notes: ["E3", "A3", "C#4", "E4", "A4", "C#5"] }, // A
];

export type Voice = "piano" | "strings" | "harp" | "bass";
export const VOICES: readonly Voice[] = ["piano", "strings", "harp", "bass"];
export type Levels = Partial<Record<Voice, number>>;

/** "F#4" → "F#3" (octaves down). */
const octave = (note: string, by: number) => note.replace(/(-?\d+)$/, (n) => String(Number(n) + by));
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#4" → 66. */
function midi(note: string) {
  const [, letter, accidental, number] = note.match(/^([A-G])(#|b)?(-?\d+)$/)!;
  return 12 * (Number(number) + 1) + STEPS[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
}

/** The strings' top line: where it sits (MIDI) and how far it may go. */
const LINE_LOW = midi("D4");
const LINE_HIGH = midi("D5");
const LINE_LEAP = 7;
let lineNote = midi("F#4");

/** Next note of the strings' line over `chord`: a chord note near the last, one or two places away, within a fifth. */
function nextLineNote(chord: Chord) {
  const tones = [...new Set([...chord.notes, ...chord.notes.map((note) => octave(note, 1))])]
    .filter((note) => midi(note) >= LINE_LOW && midi(note) <= LINE_HIGH)
    .sort((a, b) => midi(a) - midi(b));
  const near = tones.filter((note) => Math.abs(midi(note) - lineNote) <= LINE_LEAP && midi(note) !== lineNote);
  const pool = near.length ? near : tones;
  // Mostly the nearest ones: a step, sometimes two.
  pool.sort((a, b) => Math.abs(midi(a) - lineNote) - Math.abs(midi(b) - lineNote));
  const pick = pool[Math.min(pool.length - 1, Math.random() < 0.65 ? 0 : 1)];
  lineNote = midi(pick);
  return pick;
}

/** The open tank: the whole ensemble at its fullest (its own progression, the strings doubled). */
let grand = false;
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

/** The piano's range for its phrases (MIDI), where it is in the current chord's keys, and its phrase. */
const PIANO_LOW = midi("D4");
const PIANO_HIGH = midi("A5");
const piano = { at: 3, dir: 1, left: 0 };

/**
 * The piano's rhythm cells, in beats (a negative one is a rest): one note, a
 * pair, a dotted pair and its reverse, a quick run of three, a long note, a
 * rest, a note then a rest. Weighted so single notes and pairs are common and
 * runs and rests come now and then.
 */
const PIANO_CELLS: number[][] = [[1], [0.5, 0.5], [0.75, 0.25], [0.25, 0.75], [1 / 3, 1 / 3, 1 / 3], [0.25, 0.25, 0.5], [2], [-1], [0.5, -0.5], [1.5, 0.5]];
/** Sparse and calm: mostly single and long notes and rests, a pair or a run now and then. */
const PIANO_CELL_WEIGHTS = [4, 1.5, 1.2, 0.6, 0.6, 0.6, 2.5, 3.5, 2, 1.2];

/** An index into `weights`, picked in proportion. */
function pickWeighted(weights: number[]) {
  let r = Math.random() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return weights.length - 1;
}

/** The chord's notes (and their octave up) within the piano's range, low to high. */
function pianoKeys(chord: Chord) {
  return [...new Set([...chord.notes, ...chord.notes.map((note) => octave(note, 1))])]
    .filter((note) => midi(note) >= PIANO_LOW && midi(note) <= PIANO_HIGH)
    .sort((a, b) => midi(a) - midi(b));
}

const INSTRUMENTS: Record<Voice, Instrument> = {
  piano: {
    baseUrl: "/audio/piano/",
    urls: urls(["C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5"]),
    volume: -16,
    release: 3,
    play(sampler, chord, _bar, at) {
      // The chord's low note, soft, held under the whole bar and a little past it.
      sampler.triggerAttackRelease(chord.bass, BAR * 1.2, at, 0.3);
      // About a note a beat (2.2 s; 2.6 s in the open tank, calmer still), never evenly: each beat (or
      // two) is filled with a rhythm cell (one note, a pair, a dotted pair, a quick run of three,
      // a long note, a rest), so it goes "dung, du-du-dung, dung… du-dung dung". The notes walk the
      // chord in phrases, a key (sometimes two) at a time one way; a phrase's last note rings longer.
      const keys = pianoKeys(chord);
      const beat = grand ? 2.6 : 2.2;
      const beats = BAR / beat;
      let t = 0;
      while (t < beats - 0.01) {
        let cell = PIANO_CELLS[pickWeighted(PIANO_CELL_WEIGHTS)];
        const length = cell.reduce((sum, d) => sum + Math.abs(d), 0);
        if (t + length > beats + 0.01) cell = [beats - t];
        // Now and then a low note under the cell's first, from the chord's bottom.
        const low = Math.random() < (grand ? 0.3 : 0.2) ? chord.notes[Math.random() < 0.5 ? 0 : 1] : null;
        cell.forEach((d, i) => {
          const start = t;
          t += Math.abs(d);
          if (d < 0) return;
          if (piano.left <= 0) {
            const ratio = piano.at / (keys.length - 1);
            piano.dir = ratio > 0.7 ? -1 : ratio < 0.3 ? 1 : Math.random() < 0.5 ? -1 : 1;
            piano.left = 2 + Math.floor(Math.random() * 4);
          }
          let next = piano.at + piano.dir * (Math.random() < 0.8 ? 1 : 2);
          if (next < 0 || next >= keys.length) {
            piano.dir *= -1;
            next = piano.at + piano.dir;
          }
          piano.at = Math.max(0, Math.min(keys.length - 1, next));
          piano.left--;
          const note = keys[piano.at];
          const ends = piano.left === 0;
          // Quick notes a little early or late, but less than a long one.
          const when = at + start * beat + (Math.random() - 0.5) * Math.min(0.1, d * beat * 0.2);
          // The cell's first note leans in; quick ones are lighter.
          const velocity = 0.32 + Math.random() * 0.2 + (i === 0 ? 0.1 : 0) + (ends ? 0.05 : 0) - (d < 0.5 ? 0.06 : 0);
          const ring = ends ? Math.max(2, d * beat * 2.2) : Math.min(1.6, Math.max(0.35, d * beat * 1.8));
          sampler.triggerAttackRelease(note, ring, when, velocity);
          if (i === 0 && low) sampler.triggerAttackRelease(low, Math.max(1.2, length * beat * 1.4), when + 0.02, 0.3 + Math.random() * 0.12);
          // Two at once now and then, on a longer note: the key two below with it.
          const under = keys[piano.at - 2];
          if (under && d >= 1 && Math.random() < (grand ? 0.3 : 0.15)) sampler.triggerAttackRelease(under, ring, when + 0.03, velocity * 0.7);
        });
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
    play(sampler, chord, bar, at) {
      // The open tank's first bar: the strings come in a second after the bass, swelling at once.
      const first = grand && bar === 0;
      const start = first ? at + OPEN_STRINGS_AFTER : at;
      // The pad: two low notes of the chord (at or above the violin's G3), held for the bar.
      const pad = [chord.notes[1], chord.notes[2]].map((note) => (midi(note) < midi("G3") ? octave(note, 1) : note));
      for (const note of pad) {
        sampler.attack = first ? OPEN_STRINGS_ATTACK : 2.6;
        sampler.triggerAttackRelease(note, BAR * 1.05, start + Math.random() * 0.3, 0.24);
      }
      // The line on top: a new note each half bar, each swelling a little differently.
      for (let half = 0; half < 2; half++) {
        const note = nextLineNote(chord);
        const when = (half === 0 ? start : at + BAR / 2) + Math.random() * 0.4;
        const velocity = 0.28 + Math.random() * 0.12;
        sampler.attack = first && half === 0 ? OPEN_STRINGS_ATTACK : 1.2 + Math.random() * 1.4;
        sampler.triggerAttackRelease(note, BAR * 0.6, when, velocity);
        // In the open tank, the line doubled an octave down: fuller, not louder.
        if (grand) sampler.triggerAttackRelease(octave(note, -1), BAR * 0.6, when + 0.08, velocity * 0.8);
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

/** One of an instrument's two lanes: a Sampler and the gain that fades it out when the progression changes. */
type Lane = { sampler: ToneModule.Sampler; gain: ToneModule.Gain };
type Loaded = { lanes: [Lane, Lane]; level: ToneModule.Gain };
/** The lane the music is on now (0 or 1); setGrand moves it to the other. */
let lane = 0;
/** How fast each instrument's old lane fades out when the progression changes (s): the bass at once, the strings gently. */
const LANE_FADE: Record<Voice, number> = { piano: 1, strings: 1.5, harp: 1, bass: 0.2 };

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
    // The samples once; both lanes' Samplers play the same buffers.
    const buffers = new Tone.ToneAudioBuffers({
      urls: spec.urls,
      baseUrl: spec.baseUrl,
      onload: () => {
        const makeLane = (on: boolean): Lane => {
          const gain = new Tone.Gain(on ? 1 : 0).connect(filter ?? level);
          const sampler = new Tone.Sampler({
            urls: Object.fromEntries(Object.keys(spec.urls).map((note) => [note, buffers.get(note)])),
            attack: spec.attack ?? 0,
            release: spec.release,
            volume: spec.volume,
          }).connect(gain);
          return { sampler, gain };
        };
        if (voice === "piano") audioStatus.stage = "ready";
        resolve({ lanes: [makeLane(lane === 0), makeLane(lane === 1)], level });
      },
      onerror: reject,
    });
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

/** The open tank's music (true) or the rest's: the matching progression starts from its top at once, on the other lane. */
let restart = false;
export function setGrand(on: boolean) {
  if (on === grand) return;
  grand = on;
  restart = true;
}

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
      if (audioHeld()) return;
      void ctx.resume().catch(() => {});
      nextAt = null;
      return;
    }
    // The clock follows the piano; each other instrument joins the bars once its samples are in.
    void load("piano").then(() => {
      const now = ctx.currentTime;
      if (restart) {
        // Not at the next bar but now: the old lane fades out, notes already scheduled on it
        // included, and the new progression's first bar starts on the other.
        restart = false;
        bar = 0;
        const old = lane;
        const next = 1 - lane;
        lane = next;
        for (const voice of VOICES) {
          void loading.get(voice)?.then(({ lanes }) => {
            fadeLane(lanes[old].gain, 0, now, LANE_FADE[voice]);
            fadeLane(lanes[next].gain, 1, now, 0.05);
          }).catch(() => {});
        }
        nextAt = now + 0.1;
      }
      if (nextAt === null || nextAt < now) nextAt = now + 0.3;
      while (nextAt < now + AHEAD) {
        const chords = grand ? GRAND : CHORDS;
        const chord = chords[bar % chords.length];
        for (const voice of VOICES) {
          const at = nextAt;
          const which = bar;
          const ready = loading.get(voice);
          const on = lane;
          void ready?.then(({ lanes }) => {
            const { sampler } = lanes[on];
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

function fadeLane(gain: ToneModule.Gain, to: number, now: number, seconds: number) {
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(to, now + seconds);
}

/** Stops scheduling; the notes already sounding ring out. */
export function stopEnsemble() {
  if (!playing) return;
  clearInterval(playing);
  playing = null;
}

/** The audio check's test: one loud piano chord now, whatever else is going on. */
export function testPiano() {
  void load("piano").then(({ lanes, level }) => {
    const now = level.context.currentTime;
    level.gain.setValueAtTime(1, now);
    lanes[lane].sampler.triggerAttackRelease(["D4", "F#4", "A4"], 1.5, now, 1);
  }).catch(() => {});
}
