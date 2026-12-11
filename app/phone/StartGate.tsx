"use client";

// The phone's first screen, before it joins: the seabed's deep water behind
// "turn on your sound.", "tap the screen to dive in." and what to do when iOS
// asks for motion (tap Allow), white on black boxes. That one tap unlocks the page's
// audio (with a silent note, so iOS lets it play, and a silent looping clip, so
// iOS's ringer switch doesn't mute it), asks iOS for the motion
// sensor, and only then joins the room, so the visitor's icon drops into the
// projection's pool the moment they tap.

import { useState } from "react";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { audioContext, keepAudioSession, output, unlockAudio } from "@/app/_components/sound";
import { requestMotion } from "./motion";
import styles from "./StartGate.module.css";

export function StartGate({ onStart }: { onStart: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const start = () => {
    if (leaving) return;
    setLeaving(true);
    unlockAudio();
    // Through the ringer switch on phones too old for audioSession.
    keepAudioSession();
    const c = audioContext();
    void c.resume();
    const silent = c.createBufferSource();
    silent.buffer = c.createBuffer(1, 1, c.sampleRate);
    silent.connect(output());
    silent.start();
    // Join once the motion prompt is answered, so the water moves from its first frame.
    void requestMotion().then(onStart);
  };
  return (
    <main className={styles.root} data-leaving={leaving} onClick={start}>
      <WaterBackdrop />
      <p className={styles.box}>turn on your sound.</p>
      <p className={styles.box}>tap the screen to dive in.</p>
      <p className={`${styles.box} ${styles.note}`}>if your phone asks to use<br />motion &amp; orientation,<br />tap “Allow”.</p>
    </main>
  );
}
