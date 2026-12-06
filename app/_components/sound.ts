"use client";

// One AudioContext per page, shared by the ambience and the bubble one-shots.
// Browsers keep it suspended until a gesture: call unlockAudio() once on mount
// and any later tap, click or key press starts it.

let ctx: AudioContext | null = null;
const loading = new Map<string, Promise<AudioBuffer>>();
/** One-shots past this many at once are dropped, so a burst of collisions stays legible. */
const MAX_VOICES = 6;
let voices = 0;

export function audioContext(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

let master: GainNode | null = null;
let volume = 1;
const volumeListeners = new Set<(volume: number) => void>();

/** Where every sound on the page goes: one gain for the room's volume (the projection's setup panel). */
export function output(): GainNode {
  if (!master) {
    const c = audioContext();
    master = c.createGain();
    master.gain.value = volume;
    master.connect(c.destination);
  }
  return master;
}

/** 0 … 1.5. Tone's synths (chimes.ts) follow through onMasterVolume. */
export function setMasterVolume(next: number) {
  volume = Math.max(0, next);
  if (master) master.gain.setTargetAtTime(volume, master.context.currentTime, 0.05);
  for (const listener of volumeListeners) listener(volume);
}

/** Calls `listener` with the volume now and on every change; returns the unsubscribe. */
export function onMasterVolume(listener: (volume: number) => void) {
  volumeListeners.add(listener);
  listener(volume);
  return () => { volumeListeners.delete(listener); };
}

let unlocked = false;
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  // iOS 17+: play through the ringer switch, like media, instead of being muted by it.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  const resume = () => {
    const c = audioContext();
    if (c.state === "suspended") void c.resume();
  };
  for (const type of ["pointerdown", "touchend", "keydown"]) window.addEventListener(type, resume);
}

export function loadSound(url: string): Promise<AudioBuffer> {
  let buffer = loading.get(url);
  if (!buffer) {
    buffer = fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => audioContext().decodeAudioData(data));
    buffer.catch(() => loading.delete(url));
    loading.set(url, buffer);
  }
  return buffer;
}

/** Late resumes play only if they come this soon; anything older is dropped, not stacked up. */
const RESUME_GRACE_MS = 200;

/**
 * Fire and forget. rate also shifts pitch (2 = an octave up); pan is -1 … 1.
 * Called from a tap while audio is still locked, it unlocks and plays that same
 * tap (so the first button press is heard too).
 */
export function playSound(buffer: AudioBuffer, options: { rate?: number; gain?: number; pan?: number } = {}) {
  const c = audioContext();
  if (c.state === "running") start(c, buffer, options);
  else if (c.state === "suspended") {
    const asked = performance.now();
    c.resume()
      .then(() => {
        if (performance.now() - asked < RESUME_GRACE_MS) start(c, buffer, options);
      })
      .catch(() => {});
  }
}

function start(c: AudioContext, buffer: AudioBuffer, { rate = 1, gain = 1, pan = 0 }) {
  if (voices >= MAX_VOICES) return;
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const level = c.createGain();
  level.gain.value = gain;
  const panner = c.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  source.connect(level).connect(panner).connect(output());
  voices++;
  source.onended = () => {
    voices--;
    source.disconnect();
    panner.disconnect();
  };
  source.start();
}
