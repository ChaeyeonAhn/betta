"use client";

// One AudioContext per page, shared by the ambience and the bubble one-shots.
// Browsers keep it suspended until a gesture: call unlockAudio() once on mount
// and any later tap, click or key press starts it.

let ctx: AudioContext | null = null;
/** Held silent for filming (holdAudio): nothing wakes the context or plays until let go. */
let held = false;
const loading = new Map<string, Promise<AudioBuffer>>();
/** One-shots past this many at once are dropped, so a burst of collisions stays legible. */
const MAX_VOICES = 6;
let voices = 0;

export function audioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    const c = ctx;
    // Count each time the sound stops after it had been playing (iOS: a call, the lock
    // screen, another app's sound), for the audio check (?debug=audio).
    let ran = false;
    c.addEventListener("statechange", () => {
      if (c.state === "running") ran = true;
      else if (ran) {
        audioDrops.count++;
        audioDrops.last = c.state;
      }
    });
  }
  return ctx;
}

/**
 * The screen's pause for filming: the whole sound stops where it is (Tone's
 * notes and the loops included, on the same clock) and goes on from there.
 */
export function holdAudio(on: boolean) {
  if (on === held) return;
  held = on;
  if (!ctx || ctx.state === "closed") return;
  if (on) {
    void ctx.suspend().catch(() => {});
    return;
  }
  const wake: Promise<void> = ctx.resume().catch(() => {}).finally(() => { if (waking === wake) waking = null; });
  waking = wake;
}
let waking: Promise<void> | null = null;

/** Held, or not yet running again after it: the music waits rather than starting its bars over. */
export const audioHeld = () => held || waking !== null;

/** How often the sound stopped after playing, and the state it stopped in. */
export const audioDrops = { count: 0, last: "" };

let master: GainNode | null = null;
let ceiling: DynamicsCompressorNode | null = null;
let volume = 1;
const volumeListeners = new Set<(volume: number) => void>();

/**
 * The last stop before the speakers, for this page's sounds and Tone's alike
 * (tone.ts): a limiter, so a loud room volume squashes the peaks (a glass
 * breaking over the music) instead of clipping them.
 */
export function limiter(): DynamicsCompressorNode {
  if (!ceiling) {
    const c = audioContext();
    ceiling = c.createDynamicsCompressor();
    ceiling.threshold.value = -3;
    ceiling.knee.value = 0;
    ceiling.ratio.value = 20;
    ceiling.attack.value = 0.002;
    ceiling.release.value = 0.15;
    ceiling.connect(c.destination);
  }
  return ceiling;
}

/** Where every sound on the page goes: one gain for the room's volume (the projection's setup panel), then the limiter. */
export function output(): GainNode {
  if (!master) {
    const c = audioContext();
    master = c.createGain();
    master.gain.value = volume;
    master.connect(limiter());
  }
  return master;
}

/** 0 … 6 (the projection: twice its setup panel's 0 … 300%). Tone's synths (chimes.ts) follow through onMasterVolume. */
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
  // Any state but running ("suspended", or iOS's "interrupted" after a call, the lock
  // screen or another app's sound) is woken by the next touch or key, and by coming back
  // to the page. In a tap, one silent sample too: iOS may hand the sound back only once
  // something actually plays in a gesture.
  const resume = (event: Event) => {
    const c = audioContext();
    if (held || c.state === "running" || c.state === "closed") return;
    void c.resume().catch(() => {});
    if (event.type === "visibilitychange" || event.type === "pageshow") return;
    const silent = c.createBufferSource();
    silent.buffer = c.createBuffer(1, 1, c.sampleRate);
    silent.connect(output());
    silent.start();
  };
  for (const type of ["pointerdown", "touchstart", "touchend", "click", "keydown", "pageshow"]) window.addEventListener(type, resume);
  document.addEventListener("visibilitychange", (event) => { if (!document.hidden) resume(event); });
}

/** Half a second of silence as a WAV (8 kHz, 8-bit mono, so 128 is the zero line). */
function silentWav() {
  const samples = 4000;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, word: string) => { for (let i = 0; i < word.length; i++) bytes[at + i] = word.charCodeAt(i); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, "data"); view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

let session: HTMLAudioElement | null = null;
/**
 * Call from a tap. iOS mutes Web Audio with the ringer switch on silent; while
 * an HTML media element is playing, the page's audio is treated as media and
 * plays anyway (the fallback for phones where audioSession above does nothing).
 * So a silent clip loops for as long as the page is in front.
 */
export function keepAudioSession() {
  if (session) return;
  session = new Audio(silentWav());
  session.loop = true;
  session.setAttribute("playsinline", "");
  session.setAttribute("x-webkit-airplay", "deny");
  const play = () => { void session?.play().catch(() => {}); };
  play();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) session?.pause();
    else play();
  });
  // If iOS refused it (not a tap after all), the next touch starts it.
  window.addEventListener("touchend", () => { if (session?.paused && !document.hidden) play(); });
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
  if (held) return;
  const c = audioContext();
  if (c.state === "running") start(c, buffer, options);
  // "suspended", or iOS's "interrupted": wake it, and play if it comes back at once.
  else if (c.state !== "closed") {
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
