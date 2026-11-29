"use client";

import { useEffect, useRef } from "react";
import { crack, preloadChimes, shatter } from "@/app/_components/chimes";
import { audioContext, loadSound } from "@/app/_components/sound";
import type { SessionState } from "@/lib/protocol";
import { ESCAPE_CRACK_MS } from "./scenes/GridTank";

// Under the grid's wake (protocol WAKE_BEATS): a pressure drone that swells
// as the room's glass cracks, a tick for each glass that cracks by itself, and
// the placeholder's glass cracking and giving way. The typed letters ring in
// Subtitle.tsx; the creaks of a turning cell come with each `look` (Screen.tsx).

const PRESSURE = "/audio/ambient/03-pressure.mp3";
/** The drone's level while the room looks around: from `base` up to `base + swell` at full pressure. */
const PRESSURE_BASE = 0.12;
const PRESSURE_SWELL = 0.4;
/** Cracking ticks on the placeholder's glass before it gives way (ms into the escape beat). */
const ESCAPE_TICKS = [220, 560, 860, 1110, 1320, 1480];
/** A beat that started longer ago than this (a reloaded screen) doesn't replay its sounds. */
const LATE_MS = 800;

export function useWakeAudio(state: SessionState | null, clockOffset: number) {
  useEffect(preloadChimes, []);
  const wake = state?.stage === "grid" ? state.wake : null;

  // The drone.
  const gain = useRef<GainNode | null>(null);
  useEffect(() => {
    const ctx = audioContext();
    const level = ctx.createGain();
    level.gain.value = 0;
    level.connect(ctx.destination);
    gain.current = level;
    let source: AudioBufferSourceNode | null = null;
    let cancelled = false;
    loadSound(PRESSURE).then((buffer) => {
      if (cancelled) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(level);
      source.start();
    }).catch((error) => console.warn("[betta] pressure drone failed to load", error));
    return () => {
      cancelled = true;
      gain.current = null;
      source?.stop();
      level.disconnect();
    };
  }, []);
  const beat = wake?.beat;
  const pressure = wake?.pressure ?? 0;
  useEffect(() => {
    const level = gain.current;
    if (!level) return;
    const swelling = beat === "look" || beat === "escape";
    const target = swelling ? PRESSURE_BASE + PRESSURE_SWELL * (beat === "escape" ? 1 : pressure) : 0;
    const now = level.context.currentTime;
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(level.gain.value, now);
    level.gain.linearRampToValueAtTime(target, now + (swelling ? 2 : 5));
  }, [beat, pressure]);

  // A glass that cracked from looking around.
  const stirred = useRef(new Set<string>());
  const round = state?.roundId;
  useEffect(() => { stirred.current.clear(); }, [round]);
  useEffect(() => {
    if (!state || state.stage !== "grid") return;
    for (const player of state.players) {
      if (!player.stirred || stirred.current.has(player.id)) continue;
      stirred.current.add(player.id);
      crack();
    }
  }, [state]);

  // The placeholder breaking out.
  const escapeAt = beat === "escape" && wake ? wake.at - clockOffset : null;
  useEffect(() => {
    if (escapeAt === null) return;
    const since = Date.now() - escapeAt;
    if (since > LATE_MS) return;
    const timers = [
      ...ESCAPE_TICKS.map((at) => setTimeout(crack, at - since)),
      setTimeout(shatter, ESCAPE_CRACK_MS - since),
    ];
    return () => timers.forEach(clearTimeout);
  }, [escapeAt]);
}
