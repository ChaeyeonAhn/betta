"use client";

// A typed line in a black box with a white border: the wake's words, on the
// projection ("why not break it?", in the middle) and on the phones ("look
// around.", "diving…", in the middle). The box starts as just the
// caret and grows with each letter, its left edge where the finished line will
// start, so the letters never shift. Each letter rings a small bell (chimes.ts)
// when `ring` is set. `from` is the local epoch ms the line's beat began, so a
// reloaded page picks the line up where it was, without ringing the letters it missed.
// With `loop`, a line that waits ("diving…") types, rests, erases and types
// again, for as long as it is shown: the typing is the loading motion.

import { useEffect, useRef, useState } from "react";
import { chime, thud } from "@/app/_components/chimes";
import { WAKE_CHAR_MS, WAKE_TYPE_DELAY_MS } from "@/lib/protocol";
import styles from "./Subtitle.module.css";

const FADE_MS = 900;
/** loop: a letter every LOOP_CHAR_MS (slower than the projection's lines: it is a waiting motion),
 *  erasing this much faster than typing, and the empty box waits this long (ms). */
const LOOP_CHAR_MS = 360;
const ERASE_SPEED = 2;
const EMPTY_MS = 800;

/** How many letters show `elapsed` ms into a looping line that rests `rest` ms once typed. */
function looped(length: number, elapsed: number, rest: number) {
  const type = length * LOOP_CHAR_MS;
  const erase = type / ERASE_SPEED;
  const t = elapsed % (type + rest + erase + EMPTY_MS);
  if (t < type) return Math.floor(t / LOOP_CHAR_MS);
  if (t < type + rest) return length;
  if (t < type + rest + erase) return length - Math.ceil((t - type - rest) / (LOOP_CHAR_MS / ERASE_SPEED));
  return 0;
}

export function Subtitle({ text, from, hold = Infinity, place = "bottom", ring = true, voice = "bell", loop }: {
  text: string;
  from: number;
  /** ms after `from` that the line starts to fade (Infinity: it stays). */
  hold?: number;
  /** middle: the projection's centre; bottom: its foot; low: a phone, above its hint; center: a phone's middle ("diving…"). */
  place?: "middle" | "bottom" | "low" | "center";
  ring?: boolean;
  /** What each letter rings: the bell (a soft pentatonic run), or thud (one low note, the same every letter). */
  voice?: "bell" | "thud";
  /** ms the typed line rests before it is erased and typed again, over and over (no bells). */
  loop?: number;
}) {
  const typed = () => {
    const elapsed = Date.now() - from - WAKE_TYPE_DELAY_MS;
    if (loop !== undefined) return looped(text.length, Math.max(0, elapsed), loop);
    return Math.max(0, Math.min(text.length, Math.floor(elapsed / WAKE_CHAR_MS)));
  };
  const [count, setCount] = useState(typed);
  const [gone, setGone] = useState(() => Date.now() >= from + hold);
  const rung = useRef(count);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const next = typed();
      if (ring && loop === undefined) {
        for (let i = rung.current; i < next; i++) {
          if (text[i] !== " ") (voice === "thud" ? thud : chime)(i, i === text.length - 1);
        }
      }
      rung.current = next;
      setCount(next);
      setGone(Date.now() >= from + hold);
      if (Date.now() < from + hold + FADE_MS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // typed() reads only text, from and loop.
  }, [text, from, hold, ring, voice, loop]);

  return (
    <div className={styles.root} data-place={place} data-gone={gone} style={{ transitionDuration: `${FADE_MS}ms` }} aria-live="polite">
      <p className={styles.line}>
        {/* The whole line, unseen, sets where the box starts. */}
        <span className={styles.ghost} aria-hidden>{text}<span className={styles.caret} /></span>
        <span className={styles.box} aria-hidden>
          {text.slice(0, count)}
          <span className={styles.caret} data-done={count >= text.length} />
        </span>
        <span className={styles.reader}>{text}</span>
      </p>
    </div>
  );
}
