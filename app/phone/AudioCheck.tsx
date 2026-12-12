"use client";

// A small readout of the phone's sound, shown only with ?debug=audio in the URL:
// the audio context's state, the piano's (loading, ready, how many bars it has
// played, any error), how often the sound has dropped out, and buttons to play a test chord and a bubble. For
// finding out on a real phone why something can't be heard.

import { useEffect, useState } from "react";
import { audioContext, audioDrops, loadSound, playSound } from "@/app/_components/sound";
import { audioStatus as pianoStatus, testPiano } from "@/app/_components/ensemble";

export function AudioCheck() {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, []);
  const ctx = audioContext();
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession?.type ?? "n/a";
  return (
    <div style={{
      position: "fixed", left: 8, bottom: 8, zIndex: 100, padding: "8px 10px", background: "#000", color: "#fff",
      border: "1px solid #fff", font: "11px/1.5 ui-monospace, Menlo, monospace", pointerEvents: "auto",
    }}>
      <div>ctx {ctx.state} · {ctx.sampleRate}Hz · t {ctx.currentTime.toFixed(1)}</div>
      <div>session {session} · drops {audioDrops.count}{audioDrops.last && ` (${audioDrops.last})`}</div>
      <div>piano {pianoStatus.stage} · bars {pianoStatus.bars}</div>
      {pianoStatus.error && <div style={{ maxWidth: 260, wordBreak: "break-all" }}>err {pianoStatus.error}</div>}
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <button style={{ font: "inherit", padding: "4px 8px" }} onClick={() => { void ctx.resume(); testPiano(); }}>piano</button>
        <button style={{ font: "inherit", padding: "4px 8px" }} onClick={() => {
          void ctx.resume();
          void loadSound("/audio/bubbles/bubble-cluster-phone.mp3").then((b) => playSound(b));
        }}>bubble</button>
      </div>
    </div>
  );
}
