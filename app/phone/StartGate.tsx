"use client";

// The phone's first screen, before it joins: the seabed's deep water behind
// one box of instructions at a time, centred, white on black.
//   1. "Turn on your sound." and Done: that tap unlocks the page's audio (with a
//      silent note, so iOS lets it play, and a silent looping clip, so iOS's
//      ringer switch doesn't mute it) and plays one bubble, so the visitor
//      hears their sound is on.
//   2. "Tap the button to dive in." with a ※ note on the motion prompt, and Tap:
//      that tap asks iOS for the motion sensor and only then joins the room, so
//      the visitor's icon drops into the projection's pool the moment they tap.
//      Turning the phone here stirs up bubbles too, wherever the sensor already
//      answers (useTurnBubbles), as it will in the water after.

import { useState } from "react";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { audioContext, keepAudioSession, loadSound, output, playSound, unlockAudio } from "@/app/_components/sound";
import { requestMotion } from "./motion";
import styles from "./StartGate.module.css";
import { useDeviceLook } from "./useDeviceLook";
import { useTurnBubbles } from "./useTurnBubbles";

const BUBBLE = "/audio/bubbles/bubble-cluster-phone.mp3";

export function StartGate({ onStart }: { onStart: () => void }) {
  const [step, setStep] = useState<"sound" | "dive" | "leaving">("sound");
  const soundOn = () => {
    unlockAudio();
    // Through the ringer switch on phones too old for audioSession.
    keepAudioSession();
    const c = audioContext();
    void c.resume();
    const silent = c.createBufferSource();
    silent.buffer = c.createBuffer(1, 1, c.sampleRate);
    silent.connect(output());
    silent.start();
    void loadSound(BUBBLE).then((buffer) => playSound(buffer, { gain: 0.9 })).catch(() => {});
    setStep("dive");
  };
  const dive = () => {
    if (step === "leaving") return;
    setStep("leaving");
    // Join once the motion prompt is answered, so the water moves from its first frame.
    void requestMotion().then(onStart);
  };
  return (
    <main className={styles.root} data-leaving={step === "leaving"}>
      <WaterBackdrop />
      {step === "sound" ? (
        <div key="sound" className={styles.box}>
          <ol>
            <li>Turn on your sound.</li>
          </ol>
          <button type="button" className={styles.button} onClick={soundOn}>Done</button>
        </div>
      ) : (
        <DiveStep onTap={dive} />
      )}
    </main>
  );
}

/** The second step: its own component, so the turn bubbles only listen from here on. */
function DiveStep({ onTap }: { onTap: () => void }) {
  // Only the Tap button asks for motion (requestMotion), not the tap that brought this step up.
  const { look } = useDeviceLook({ askOnTap: false });
  useTurnBubbles(look);
  return (
    <div className={styles.box}>
      <ol start={2}>
        <li>Tap the button to dive in.</li>
      </ol>
      <p className={styles.note}>If your phone asks to use motion &amp; orientation, tap “Allow”.</p>
      <button type="button" className={styles.button} onClick={onTap}>Tap</button>
    </div>
  );
}
