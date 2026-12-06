"use client";

// A real piano on the phone, from "surf through the app!" to the card:
// Salamander Grand Piano samples (Alexander Holm, CC-BY 3.0, via
// tonejs.github.io/audio/salamander), a few of them in public/audio/piano,
// played by a Tone.js Sampler that fills the notes in between. Soft, sparse
// notes from D major pentatonic, now and then two together; during the feed it
// plays over the feed's hum (FakeFeed's loop).

import type * as ToneModule from "tone";
import { audioContext } from "./sound";
import { loadTone } from "./tone";

const NOTES = ["D4", "F#4", "A4", "B4", "D5", "E5", "F#5"];
/** Seconds between notes, at random within this. */
const GAP_S = [2.4, 5] as const;
const PAIR_CHANCE = 0.3;

let piano: Promise<{ Tone: typeof ToneModule; sampler: ToneModule.Sampler }> | null = null;

function load() {
  piano ??= loadTone().then(async (Tone) => {
    const reverb = new Tone.Reverb({ decay: 4, preDelay: 0.02, wet: 0.28 }).toDestination();
    await reverb.ready;
    const sampler = new Tone.Sampler({
      urls: { C4: "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3", A4: "A4.mp3", C5: "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3", A5: "A5.mp3" },
      baseUrl: "/audio/piano/",
      release: 1.8,
      volume: -7,
    }).connect(reverb);
    await Tone.loaded();
    return { Tone, sampler };
  });
  piano.catch(() => { piano = null; });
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
  play();
}

function play(): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const next = (first = false) => {
    const wait = first ? 1.2 : GAP_S[0] + Math.random() * (GAP_S[1] - GAP_S[0]);
    timer = setTimeout(() => {
      if (stopped) return;
      // iOS can leave the context "interrupted" (a call, the lock screen): wake it, and play from the next note.
      if (audioContext().state !== "running") void audioContext().resume().catch(() => {});
      else {
        void load().then(({ Tone, sampler }) => {
          if (stopped) return;
          const now = Tone.now();
          const i = Math.floor(Math.random() * NOTES.length);
          sampler.triggerAttackRelease(NOTES[i], 3.5, now, 0.5 + Math.random() * 0.25);
          // Now and then a second note, a little above, a moment later.
          if (Math.random() < PAIR_CHANCE) {
            const j = Math.min(NOTES.length - 1, i + 2);
            sampler.triggerAttackRelease(NOTES[j], 3, now + 0.32, 0.4 + Math.random() * 0.2);
          }
        }).catch((error) => console.warn("[betta] piano failed", error));
      }
      next();
    }, wait * 1000);
  };
  next(true);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
