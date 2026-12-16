// The session recording's encoder (sessionRecorder.ts), off the projection's thread:
// PCM blocks come straight from the audio tap over a MessagePort and are turned
// into MP3 as they arrive, so only the MP3 is ever kept.

import { createMp3Encoder } from "wasm-media-encoders";

type Start = { cmd: "start"; sampleRate: number; port: MessagePort };
type End = { cmd: "end" };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Start | End>) => void) | null;
  postMessage(message: { mp3: Blob }): void;
};

const MP3_RATES = [32000, 44100, 48000];
let encoder: Awaited<ReturnType<typeof createMp3Encoder>> | null = null;
let ready: Promise<void> | null = null;
const parts: Uint8Array<ArrayBuffer>[] = [];

scope.onmessage = async ({ data }) => {
  if (data.cmd === "start") {
    const { sampleRate, port } = data;
    ready = createMp3Encoder().then((created) => {
      encoder = created;
      encoder.configure({
        sampleRate,
        channels: 2,
        bitrate: 192,
        ...(MP3_RATES.includes(sampleRate) ? {} : { outputSampleRate: 48000 as const }),
      });
      // Blocks that came while the encoder loaded wait in the port until now.
      port.onmessage = ({ data: [left, right] }: MessageEvent<[Float32Array, Float32Array]>) => {
        parts.push(encoder!.encode([left, right]).slice());
      };
    });
    return;
  }
  await ready;
  if (encoder) parts.push(encoder.finalize().slice());
  scope.postMessage({ mp3: new Blob(parts, { type: "audio/mpeg" }) });
};
