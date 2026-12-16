"use client";

// The session's sound, recorded to an MP3 (Screen.tsx): from the moment the room
// leaves the lobby (Space) until it is back there (R). Everything the projection
// plays meets at the page's limiter (sound.ts); a tap on it hands the samples over
// in blocks, and each is encoded to MP3 as it comes (LAME in WebAssembly, well under
// a millisecond a block), so only the MP3 is ever kept. While the work is paused
// the audio context is suspended, so the pause leaves no gap: the file runs on
// like the filmed work does. At the end the browser downloads it, named after when
// the session started.

import { audioContext, limiter } from "@/app/_components/sound";

/** The audio thread's side: stereo blocks of this many frames (~85 ms), posted to the page. */
const TAP = `
const FRAMES = 4096;
registerProcessor("betta-tap", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = true;
    this.left = new Float32Array(FRAMES);
    this.right = new Float32Array(FRAMES);
    this.n = 0;
    this.port.onmessage = ({ data }) => {
      if (data.stop) this.on = false;
    };
  }
  process(inputs) {
    if (!this.on) return false;
    const [a, b = a] = inputs[0];
    for (let i = 0; i < 128; i++) {
      this.left[this.n] = a ? a[i] : 0;
      this.right[this.n] = b ? b[i] : 0;
      if (++this.n === FRAMES) {
        this.port.postMessage([this.left, this.right], [this.left.buffer, this.right.buffer]);
        this.left = new Float32Array(FRAMES);
        this.right = new Float32Array(FRAMES);
        this.n = 0;
      }
    }
    return true;
  }
});
`;

type Encoder = Awaited<ReturnType<typeof import("wasm-media-encoders").createMp3Encoder>>;
type Tap = { node: AudioWorkletNode; encoder: Encoder; parts: Uint8Array<ArrayBuffer>[] };
const MP3_RATES = [32000, 44100, 48000];
let recording: { startedAt: Date; tap: Promise<Tap | null> } | null = null;
let tapModule: Promise<void> | null = null;

/** Whether a session is being recorded now. */
export const isRecording = () => recording !== null;

/** Starts recording the page's sound (no-op if it already is). */
export function startSessionRecording() {
  if (recording) return;
  const startedAt = new Date();
  recording = {
    startedAt,
    tap: connectTap().catch((error) => {
      console.warn("[recording] could not start", error);
      return null;
    }),
  };
  console.log(`[recording] session from ${stamp(startedAt, " ", ":")}`);
}

async function connectTap(): Promise<Tap> {
  const ctx = audioContext();
  tapModule ??= ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: "text/javascript" })));
  const [, { createMp3Encoder }] = await Promise.all([tapModule, import("wasm-media-encoders")]);
  const encoder = await createMp3Encoder();
  encoder.configure({
    sampleRate: ctx.sampleRate,
    channels: 2,
    bitrate: 192,
    ...(MP3_RATES.includes(ctx.sampleRate) ? {} : { outputSampleRate: 48000 as const }),
  });
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const node = new AudioWorkletNode(ctx, "betta-tap", {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [1],
    channelCount: 2,
    channelCountMode: "explicit",
    channelInterpretation: "speakers",
  });
  // The encoder's output is its own memory: copy each block out.
  node.port.onmessage = ({ data: [left, right] }: MessageEvent<[Float32Array, Float32Array]>) => {
    parts.push(encoder.encode([left, right]).slice());
  };
  limiter().connect(node);
  // Its output is silence; connected only so the context keeps running it.
  node.connect(ctx.destination);
  return { node, encoder, parts };
}

/** Ends the recording and downloads it as betta-session-<start>.mp3. */
export async function stopSessionRecording() {
  const current = recording;
  if (!current) return;
  recording = null;
  const tap = await current.tap;
  if (!tap) return;
  const { node, encoder, parts } = tap;
  limiter().disconnect(node);
  node.disconnect();
  node.port.postMessage({ stop: true });
  node.port.onmessage = null;
  parts.push(encoder.finalize().slice());
  const file = new Blob([id3(current.startedAt), ...parts], { type: "audio/mpeg" });
  const name = `betta-session-${stamp(current.startedAt, "_", "-")}.mp3`;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  console.log(`[recording] saved ${name} (${(file.size / 1e6).toFixed(1)} MB)`);
}

/** Local time: 2026-12-16<between>14<colon>03<colon>22. */
function stamp(at: Date, between: string, colon: string) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}${between}`
    + `${two(at.getHours())}${colon}${two(at.getMinutes())}${colon}${two(at.getSeconds())}`;
}

/** An ID3v2.4 tag with the session's start: title "betta session <start>" and recording time. */
function id3(startedAt: Date) {
  const encoder = new TextEncoder();
  const syncsafe = (n: number) => [(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f];
  const frame = (id: string, text: string) => {
    const body = [3, ...encoder.encode(text)]; // 3: UTF-8
    return [...encoder.encode(id), ...syncsafe(body.length), 0, 0, ...body];
  };
  const frames = [
    ...frame("TIT2", `betta session ${stamp(startedAt, " ", ":")}`),
    ...frame("TDRC", stamp(startedAt, "T", ":")),
  ];
  return new Uint8Array([...encoder.encode("ID3"), 4, 0, 0, ...syncsafe(frames.length), ...frames]);
}
