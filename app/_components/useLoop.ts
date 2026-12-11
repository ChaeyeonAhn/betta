"use client";

import { useEffect, useRef } from "react";
import { audioContext, loadSound, output, unlockAudio } from "./sound";

type Options = {
  /** The loop's length from its first audible sample (the file may be a little longer). */
  seconds: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
};

/**
 * Loops `src` while `playing`, fading in and out. Used for the projection's
 * tank hum (useAmbience); the phone plays no background loop.
 *
 * Plays through Web Audio, not <audio loop>, so the loop has no gap. An MP3 may
 * still carry the encoder's leading silence after decoding, so the loop starts at
 * the first audible sample and runs exactly `seconds` from there.
 *
 * Browsers keep audio suspended until a gesture; the first key press or tap starts it.
 */
export function useLoop(src: string, playing: boolean, { seconds, volume, fadeIn, fadeOut }: Options) {
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    unlockAudio();
    const ctx = audioContext();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(output());
    gainRef.current = gain;

    let cancelled = false;
    let source: AudioBufferSourceNode | null = null;
    loadSound(src)
      .then((buffer) => {
        if (cancelled) return;
        const samples = buffer.getChannelData(0);
        const scan = Math.min(samples.length, Math.round(buffer.sampleRate * 0.2));
        let first = 0;
        while (first < scan && Math.abs(samples[first]) < 1e-3) first++;
        if (first === scan) first = 0;
        const loopStart = first / buffer.sampleRate;

        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = loopStart;
        source.loopEnd = Math.min(buffer.duration, loopStart + seconds);
        source.connect(gain);
        source.start(0, loopStart);
      })
      .catch((error) => console.warn("[betta] loop failed to load", src, error));

    return () => {
      cancelled = true;
      gainRef.current = null;
      source?.stop();
      gain.disconnect();
    };
  }, [src, seconds]);

  useEffect(() => {
    const gain = gainRef.current;
    if (!gain) return;
    const now = gain.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(playing ? volume : 0, now + (playing ? fadeIn : fadeOut));
  }, [playing, volume, fadeIn, fadeOut]);
}
