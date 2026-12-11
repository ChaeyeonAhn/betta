"use client";

// A typed line in a black box with a white border: the wake's words, on the
// projection (WAKE_TEXT.go, at the bottom centre) and on the phones ("look
// around.", "why not break it?", in the middle). The box starts as just the
// caret and grows with each letter, its left edge where the finished line will
// start, so the letters never shift. Each letter rings a small bell (chimes.ts)
// when `ring` is set. `from` is the local epoch ms the line's beat began, so a
// reloaded page picks the line up where it was, without ringing the letters it missed.

import { useEffect, useRef, useState } from "react";
import { chime } from "@/app/_components/chimes";
import { WAKE_CHAR_MS, WAKE_TYPE_DELAY_MS } from "@/lib/protocol";
import styles from "./Subtitle.module.css";

const FADE_MS = 900;

export function Subtitle({ text, from, hold = Infinity, place = "bottom", ring = true, pulse = 0 }: {
  text: string;
  from: number;
  /** ms after `from` that the line starts to fade (Infinity: it stays). */
  hold?: number;
  /** middle: the projection's centre; bottom: its foot; low: a phone, above its hint; center: a phone's question. */
  place?: "middle" | "bottom" | "low" | "center";
  ring?: boolean;
  /** Once typed, the last this-many letters pulse slowly (the dots of "diving…"), with no caret. */
  pulse?: number;
}) {
  const typed = () => Math.max(0, Math.min(text.length, Math.floor((Date.now() - from - WAKE_TYPE_DELAY_MS) / WAKE_CHAR_MS)));
  const [count, setCount] = useState(typed);
  const [gone, setGone] = useState(() => Date.now() >= from + hold);
  const rung = useRef(count);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const next = typed();
      if (ring) {
        for (let i = rung.current; i < next; i++) {
          if (text[i] !== " ") chime(i, i === text.length - 1);
        }
      }
      rung.current = next;
      setCount(next);
      setGone(Date.now() >= from + hold);
      if (Date.now() < from + hold + FADE_MS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // typed() reads only text and from.
  }, [text, from, hold, ring]);

  return (
    <div className={styles.root} data-place={place} data-gone={gone} style={{ transitionDuration: `${FADE_MS}ms` }} aria-live="polite">
      <p className={styles.line}>
        {/* The whole line, unseen, sets where the box starts. */}
        <span className={styles.ghost} aria-hidden>{text}<span className={styles.caret} /></span>
        <span className={styles.box} aria-hidden>
          {pulse > 0 && count >= text.length
            ? <>{text.slice(0, -pulse)}<span className={styles.pulse}>{text.slice(-pulse)}</span></>
            : text.slice(0, count)}
          {!(pulse > 0 && count >= text.length) && <span className={styles.caret} data-done={count >= text.length} />}
        </span>
        <span className={styles.reader}>{text}</span>
      </p>
    </div>
  );
}
