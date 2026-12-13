"use client";

// Synthesised one-shots for the grid's wake-up (Tone.js, on the page's shared
// AudioContext from sound.ts, so the same gesture unlocks both):
//
//   chime    one typed letter of the subtitle: a soft, low bell through a low-pass, a lower, longer one to end the line
//   thud     one typed letter of "why not break it?": the letter bell an octave down, a low G to end it
//   crack    a glass cracking: a sharp snap, a crackle and a glassy ring
//   shatter  a glass giving way: a snap and a crackle, then glass pieces falling away, clinking and bouncing for two seconds
//   creak    a cell straining as its visitor looks around
//   notify   a phone's notification, bright and unfiltered, to make the room look down
//   bloom    the phone's betta becoming its adult: a low swell and a slow rising bell
//   bloomRoom  the same moment on the projection, for each betta: one soft note of the music's key over a swell
//   whoosh   the projection pulling back over the filling grid: sea wind rushing past, a high
//            hiss sweeping down into a low swell and away ("pshhh…")
//   cardIn   the betta card arriving: a short, sharp "tteu-ro-rong!", three quick high notes up, the last one accented
//   joined   a new visitor's icon landing in the lobby pool: one muffled letter bell (C4), like the subtitles'
//
// Tone is loaded on first use, so it stays out of the server render and the first paint.

import type * as ToneModule from "tone";
import { audioContext } from "./sound";
import { loadTone } from "./tone";

type Kit = {
  Tone: typeof ToneModule;
  bell: ToneModule.PolySynth;
  tick: ToneModule.MetalSynth;
  snap: ToneModule.NoiseSynth;
  ring: ToneModule.PolySynth;
  burst: ToneModule.NoiseSynth;
  thump: ToneModule.MembraneSynth;
  strain: ToneModule.MonoSynth;
  ping: ToneModule.PolySynth;
  /** Slow-breathing pads for swells and chords. */
  swell: ToneModule.PolySynth;
  /** The shared reverb, for one-offs built on the spot (whoosh). */
  room: ToneModule.Reverb;
  /** A bright bell that dies at once, nearly dry, for cardIn. */
  chirp: ToneModule.PolySynth;
};

let kit: Promise<Kit> | null = null;

function load() {
  kit ??= loadTone().then(async (Tone) => {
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
      envelope: { attack: 0.001, decay: 0.09, release: 0.05 },
      harmonicity: 7.3,
      modulationIndex: 30,
      resonance: 7400,
      octaves: 1.4,
      volume: -20,
    }).connect(reverb);
    // Glass: a short bright snap of noise, and the pane ringing high for a moment after.
    const glass = new Tone.Filter({ type: "highpass", frequency: 2400, Q: 0.7 }).connect(reverb);
    const snap = new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0 },
      volume: -12,
    }).connect(glass);
    const ring = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.3 },
      volume: -22,
    }).connect(reverb);
    ring.maxPolyphony = 96;
    const burst = new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0 },
      volume: -10,
    }).connect(new Tone.Filter(1800, "highpass").connect(reverb));
    const thump = new Tone.MembraneSynth({
      pitchDecay: 0.06,
      octaves: 4,
      envelope: { attack: 0.001, decay: 0.45, sustain: 0, release: 0.2 },
      volume: -14,
    }).connect(reverb);
    const strain = new Tone.MonoSynth({
      oscillator: { type: "sawtooth" },
      filter: { type: "bandpass", Q: 9, rolloff: -24 },
      envelope: { attack: 0.05, decay: 0.3, sustain: 0.15, release: 0.3 },
      filterEnvelope: { attack: 0.04, decay: 0.32, sustain: 0.3, baseFrequency: 240, octaves: 1.1 },
      volume: -32,
    }).connect(reverb);
    // The notification: a clean two-note bell, not through the muffle.
    const ping = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.5,
      modulationIndex: 2.2,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 1.2 },
      modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.3 },
      volume: -6,
    }).connect(reverb);
    const swell = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 1.1, decay: 0.8, sustain: 0.6, release: 3.2 },
      volume: -20,
    }).connect(reverb);
    swell.maxPolyphony = 16;
    // Mostly dry, so it stays short and sharp: a touch of room through the reverb, the rest straight out.
    const dry = new Tone.Gain(0.8).toDestination();
    const chirp = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3,
      modulationIndex: 2.6,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.12 },
      modulationEnvelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.08 },
      volume: -4,
    });
    chirp.connect(dry);
    chirp.connect(new Tone.Gain(0.25).connect(reverb));
    return { Tone, bell, tick, snap, ring, burst, thump, strain, ping, swell, room: reverb, chirp };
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
/** The subtitles' bells (chime, thud), louder than the rest of the kit's (+3 dB), to carry over the room. */
const SUBTITLE_GAIN = 1.4;
const subtitle = (velocity: number) => Math.min(1, velocity * SUBTITLE_GAIN);

/** One typed letter. `index` picks the note, so the same line always rings the same way. */
export function chime(index: number, last = false) {
  play(({ bell }, now) => {
    if (last) {
      bell.triggerAttackRelease("G3", 1.4, now, subtitle(0.7));
      return;
    }
    const note = LETTER_NOTES[(index * 7 + (index >> 2)) % LETTER_NOTES.length];
    bell.triggerAttackRelease(note, 0.12, now, subtitle(0.35 + ((index * 37) % 10) / 30));
  });
}

// The letter bell's run an octave down, for the line that asks the room.
const LOW_LETTER_NOTES = ["C3", "D3", "E3", "G3", "A3", "C4"];

/** One typed letter of "why not break it?": the letter bell an octave down ("dung-dang" low), a low G to end. */
export function thud(index: number, last = false) {
  play(({ bell }, now) => {
    if (last) {
      bell.triggerAttackRelease("G2", 1.6, now, subtitle(0.8));
      return;
    }
    const note = LOW_LETTER_NOTES[(index * 7 + (index >> 2)) % LOW_LETTER_NOTES.length];
    bell.triggerAttackRelease(note, 0.16, now, subtitle(0.45 + ((index * 37) % 10) / 30));
  });
}

/**
 * The camera pulling back over the filling grid: like sea wind rushing past.
 * Pink noise through a band-pass that sweeps down from a rush to a murmur,
 * low-passed so it stays muffled, and brown noise under it for the swell, all quiet, rising over the first third of
 * `seconds` and dying away over the rest. Built for the one call and dropped after.
 */
export function whoosh(seconds = 9) {
  play(({ Tone, room }, now) => {
    const end = now + seconds;
    const peak = now + seconds * 0.3;
    const air = new Tone.Gain(0).connect(room);
    // Low-passed on top of the band, so it is a muffled rush, never a hiss.
    const dull = new Tone.Filter({ type: "lowpass", frequency: 900, Q: 0.4 }).connect(air);
    const band = new Tone.Filter({ type: "bandpass", frequency: 1500, Q: 0.7 }).connect(dull);
    const hiss = new Tone.Noise("pink").connect(band);
    band.frequency.setValueAtTime(1500, now);
    band.frequency.exponentialRampToValueAtTime(260, end);
    air.gain.setValueAtTime(0, now);
    air.gain.linearRampToValueAtTime(0.064, peak);
    air.gain.exponentialRampToValueAtTime(0.001, end);
    const body = new Tone.Gain(0).connect(room);
    const low = new Tone.Filter({ type: "lowpass", frequency: 240, Q: 0.5 }).connect(body);
    const rush = new Tone.Noise("brown").connect(low);
    body.gain.setValueAtTime(0, now);
    body.gain.linearRampToValueAtTime(0.09, now + seconds * 0.38);
    body.gain.exponentialRampToValueAtTime(0.001, end);
    hiss.start(now).stop(end + 0.1);
    rush.start(now).stop(end + 0.1);
    setTimeout(() => [hiss, band, dull, air, rush, low, body].forEach((node) => node.dispose()), (seconds + 1.5) * 1000);
  });
}

/** A glass cracking. `strength` 0–1: a hairline (a tap) up to a long split. */
export function crack(strength = 0.6) {
  play(({ tick, snap, ring }, now) => {
    snap.triggerAttackRelease(0.03 + strength * 0.05, now, 0.6 + strength * 0.4);
    // The crack runs: a few clicks close together, quieter as it goes.
    const clicks = 2 + Math.round(strength * 4);
    for (let i = 0; i < clicks; i++) {
      tick.triggerAttackRelease(900 + Math.random() * 900, 0.04, now + i * (0.018 + Math.random() * 0.02), 1 - i / (clicks + 1));
    }
    ring.triggerAttackRelease(2600 + Math.random() * 2200, 0.3, now + 0.01, 0.25 + strength * 0.35);
  });
}

/** A glass giving way: the burst and the thump, then the shards falling. */
export function shatter() {
  play(({ snap, burst, thump, tick, ring }, now) => {
    // The pane cracks through: a sharp snap and a crackle, only a breath of noise and a soft knock under it.
    snap.triggerAttackRelease(0.06, now, 0.9);
    burst.triggerAttackRelease(0.2, now, 0.25);
    thump.triggerAttackRelease(90, 0.2, now, 0.25);
    for (let i = 0; i < 7; i++) {
      tick.triggerAttackRelease(900 + Math.random() * 1600, 0.03, now + i * 0.022 + Math.random() * 0.015, 0.9 - i * 0.1);
    }
    // Then the pieces falling away and landing: high glassy clinks, thick at first and thinning out
    // over two seconds, many with a smaller bounce just after, a metal tick now and then.
    const pieces = 44;
    for (let i = 0; i < pieces; i++) {
      const at = now + 0.06 + 2.1 * Math.pow(i / pieces, 1.7) + Math.random() * 0.04;
      const pitch = 2600 + Math.random() * 5200;
      const weight = 0.55 - (i / pieces) * 0.4;
      ring.triggerAttackRelease(pitch, 0.05 + Math.random() * 0.1, at, weight);
      if (Math.random() < 0.55) ring.triggerAttackRelease(pitch * (1.01 + Math.random() * 0.04), 0.04, at + 0.07 + Math.random() * 0.1, weight * 0.45);
      if (Math.random() < 0.25) tick.triggerAttackRelease(1800 + Math.random() * 2400, 0.02, at + 0.01, weight * 0.8);
    }
  });
}

/** A notification on the phone: two bright notes. */
export function notify() {
  play(({ ping }, now) => {
    ping.triggerAttackRelease("E6", 0.5, now, 0.8);
    ping.triggerAttackRelease("B6", 0.9, now + 0.13, 0.7);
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

/** The phone's betta becoming its adult (GROW_MS): a low swell under a slow rising bell. */
export function bloom() {
  play(({ swell, bell }, now) => {
    swell.triggerAttackRelease(["D3", "A3"], 2.2, now, 0.5);
    ["D4", "A4", "D5", "F#5"].forEach((note, i) => bell.triggerAttackRelease(note, 0.6, now + 0.25 + i * 0.32, 0.55 - i * 0.06));
  });
}

// The music's key (D major, ensemble.ts) as a pentatonic, each note with the one an octave down:
// any of them over any chord, and several at once, still agree.
const ROOM_BLOOM_NOTES = [["D3", "D4"], ["E3", "E4"], ["F#3", "F#4"], ["A3", "A4"], ["B3", "B4"], ["D4", "D5"]];

/** A betta becoming its adult, on the projection: a soft swell and one bell, on a note picked at random. `gain` 0 … 1. */
export function bloomRoom(gain = 1) {
  const [low, high] = ROOM_BLOOM_NOTES[Math.floor(Math.random() * ROOM_BLOOM_NOTES.length)];
  play(({ swell, bell }, now) => {
    swell.triggerAttackRelease(low, 2.2, now, 0.45 * gain);
    bell.triggerAttackRelease(high, 0.8, now + 0.2, 0.5 * gain);
  });
}

/** The betta card arriving on the phone: unmistakable but gentle, the notification's bright bell rising over a soft chord. */
export function cardIn() {
  play(({ chirp }, now) => {
    // "tteu-ro-rong!": two grace notes close together, then the accented top, a little longer.
    chirp.triggerAttackRelease("C#6", 0.05, now, 0.55);
    chirp.triggerAttackRelease("E6", 0.05, now + 0.055, 0.65);
    chirp.triggerAttackRelease("A6", 0.14, now + 0.11, 1);
  });
}

/**
 * A new visitor's icon landing in the lobby pool: the same letter bell its fry rings
 * when its cell appears after the dive (GridTank), on a note picked from its id, so a
 * room joining is a little run up and down rather than one note over and over.
 */
export function joined(id: string) {
  chime(bellIndex(id));
}

/** A visitor's own note in the letter bell's run (joined, and their fry's cell appearing). */
export function bellIndex(id: string) {
  let index = 0;
  for (const char of id) index = (index * 31 + char.charCodeAt(0)) % 997;
  return index;
}
