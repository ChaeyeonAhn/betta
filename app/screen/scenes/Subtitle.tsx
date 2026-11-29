"use client";

// The wake's line (protocol WAKE_TEXT.go), the only words the projection shows.
// Small, lowercase, at the bottom centre.
// Typed one letter at a time, each with a small bell (chimes.ts), then held
// and faded. `from` is the local epoch ms the line's beat began, so a reloaded
// screen picks the line up where it was, without ringing the letters it missed.

import { useEffect, useRef, useState } from "react";
import { chime } from "@/app/_components/chimes";
import { WAKE_CHAR_MS, WAKE_TYPE_DELAY_MS } from "@/lib/protocol";
import styles from "./Subtitle.module.css";

const FADE_MS = 900;

export function Subtitle({ text, from, hold }: {
  text: string;
  from: number;
  /** ms after `from` that the line starts to fade. */
  hold: number;
}) {
  const typed = () => Math.max(0, Math.min(text.length, Math.floor((Date.now() - from - WAKE_TYPE_DELAY_MS) / WAKE_CHAR_MS)));
  const [count, setCount] = useState(typed);
  const [gone, setGone] = useState(() => Date.now() >= from + hold);
  const rung = useRef(count);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const next = typed();
      for (let i = rung.current; i < next; i++) {
        if (text[i] !== " ") chime(i, i === text.length - 1);
      }
      rung.current = next;
      setCount(next);
      setGone(Date.now() >= from + hold);
      if (Date.now() < from + hold + FADE_MS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // typed() reads only text and from.
  }, [text, from, hold]);

  return (
    <div className={styles.root} data-gone={gone} style={{ transitionDuration: `${FADE_MS}ms` }} aria-live="polite">
      <p className={styles.line}>
        <span aria-hidden>{text.slice(0, count)}</span>
        <span className={styles.caret} data-done={count >= text.length} aria-hidden />
        {/* The rest of the line, unseen, keeps the box its final width while it types. */}
        <span className={styles.rest} aria-hidden>{text.slice(count)}</span>
        <span className={styles.reader}>{text}</span>
      </p>
    </div>
  );
}
