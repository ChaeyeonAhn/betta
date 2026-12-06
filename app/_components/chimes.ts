"use client";

// Synthesised one-shots for the grid's wake-up (Tone.js, on the page's shared
// AudioContext from sound.ts, so the same gesture unlocks both):
//
//   chime    one typed letter of the subtitle: a soft, low bell through a low-pass, a lower, longer one to end the line
//   crack    a glass cracking: a sharp snap, a crackle and a glassy ring
//   shatter  a glass giving way: a burst, a thump, then shards falling for a second and a half
//   creak    a cell straining as its visitor looks around
//   notify   a phone's notification, bright and unfiltered, to make the room look down
//   bloom    the phone's betta becoming its adult: a low swell and a slow rising bell
//   cardIn   the betta card arriving: two soft bell notes
//   joined   a new visitor's icon landing in the lobby pool: one bell, like the subtitle's
//   release  the grid going and the open tank coming: the last glass falling,
//            water rushing open, a low swell and a bright chord over it
//
// Tone is loaded on first use, so it stays out of the server render and the first paint.

import type * as ToneModule from "tone";
import { audioContext, onMasterVolume } from "./sound";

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
  /** Noise through a low-pass that opens: water rushing. */
  wash: ToneModule.NoiseSynth;
  washFilter: ToneModule.Filter;
};

let kit: Promise<Kit> | null = null;

function load() {
  kit ??= import("tone").then(async (Tone) => {
    Tone.setContext(audioContext());
    // The room's volume (sound.ts output()) reaches Tone through its own destination.
    onMasterVolume((volume) => { Tone.getDestination().volume.value = volume > 0 ? Tone.gainToDb(volume) : -Infinity; });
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
    ring.maxPolyphony = 48;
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
    const washFilter = new Tone.Filter({ type: "lowpass", frequency: 300, Q: 0.8, rolloff: -24 }).connect(reverb);
    const wash = new Tone.NoiseSynth({
      noise: { type: "pink" },
      envelope: { attack: 0.6, decay: 2.4, sustain: 0 },
      volume: -16,
    }).connect(washFilter);
    return { Tone, bell, tick, snap, ring, burst, thump, strain, ping, swell, wash, washFilter };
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
    snap.triggerAttackRelease(0.08, now, 1);
    burst.triggerAttackRelease(0.9, now, 1);
    thump.triggerAttackRelease(70, 0.4, now, 0.8);
    for (let i = 0; i < 8; i++) {
      tick.triggerAttackRelease(700 + Math.random() * 1400, 0.04, now + i * 0.03 + Math.random() * 0.02, 1 - i * 0.1);
    }
    // Shards: thick at first, thinning out as they land.
    for (let i = 0; i < 26; i++) {
      const at = now + 0.08 + 1.5 * Math.pow(i / 26, 1.8) + Math.random() * 0.05;
      ring.triggerAttackRelease(2200 + Math.random() * 4200, 0.12 + Math.random() * 0.2, at, 0.5 - (i / 26) * 0.35);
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

/** The betta card arriving on the phone: two soft bell notes. */
export function cardIn() {
  play(({ bell }, now) => {
    bell.triggerAttackRelease("A4", 0.5, now, 0.5);
    bell.triggerAttackRelease("E5", 0.9, now + 0.16, 0.45);
  });
}

/**
 * The walls coming down for good (grid → open): the last glass falls, water
 * rushes open, and a low swell carries a bright chord, as the grid's
 * pressure drone lets go.
 */
export function release() {
  play(({ snap, tick, ring, wash, washFilter, swell, thump }, now) => {
    snap.triggerAttackRelease(0.06, now, 0.8);
    thump.triggerAttackRelease(55, 0.6, now, 0.6);
    for (let i = 0; i < 14; i++) {
      const at = now + 0.05 + 0.7 * Math.pow(i / 14, 1.6) + Math.random() * 0.04;
      if (i < 5) tick.triggerAttackRelease(800 + Math.random() * 1200, 0.04, at, 0.8 - i * 0.12);
      ring.triggerAttackRelease(2400 + Math.random() * 3600, 0.15, at, 0.4 - (i / 14) * 0.3);
    }
    washFilter.frequency.cancelScheduledValues(now);
    washFilter.frequency.setValueAtTime(300, now);
    washFilter.frequency.exponentialRampToValueAtTime(3800, now + 1.6);
    washFilter.frequency.exponentialRampToValueAtTime(900, now + 3.4);
    wash.triggerAttackRelease(3, now + 0.1, 0.9);
    swell.triggerAttackRelease(["D2", "A2", "D3"], 3.2, now + 0.2, 0.7);
    swell.triggerAttackRelease(["D5", "F#5", "A5", "E6"], 2.6, now + 1.1, 0.35);
  });
}

/** A new visitor's icon landing in the lobby pool: one bell, the subtitle's, held a little. */
export function joined() {
  play(({ bell }, now) => {
    bell.triggerAttackRelease("C5", 0.9, now, 0.6);
  });
}
