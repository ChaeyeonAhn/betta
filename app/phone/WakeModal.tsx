"use client";

// The phone stepping aside for the projection, in words or in black.
//   caught    as the feed ends: "you're all caught up!", a modal that can't be closed
//   dark      then black, while the projection gets ready to show the betta
//   diving    black with "diving…" typed in its box, while the projection dives (before the phone rings)
//   surf      after the name: "surf through the app!" (taps don't close it; it goes by itself)
//   question  the grid's wake: "why not break it?", typed in its box (the same)
// Words only explain; an action's icon comes when it is due (Cell's hint).

import { Subtitle } from "@/app/screen/scenes/Subtitle";
import { WAKE_TEXT } from "@/lib/protocol";
import styles from "./WakeModal.module.css";

/** The must-read modals ("surf through the app!", "why not break it?" once typed) stay this long and ignore taps. */
export const MODAL_HOLD_MS = 5000;

export function WakeModal({ kind, onTap, from = 0, instant = false }: {
  kind: "caught" | "dark" | "diving" | "surf" | "question";
  /** Shown at once, with no fade in (the black before the phone rings, so nothing under it shows through). */
  instant?: boolean;
  onTap?: () => void;
  /** question, diving: local epoch ms the line began, for its typing. */
  from?: number;
}) {
  const label = kind === "dark" ? undefined : WAKE_TEXT[kind];
  return (
    <div className={styles.root} data-kind={kind} data-instant={instant} role="dialog" aria-modal aria-label={label ?? "wait"} onPointerUp={onTap}>
      {kind === "caught" && (
        <div className={styles.card}>
          {/* A ring with a tick, as feeds end. */}
          <svg className={styles.done} viewBox="0 0 48 48" aria-hidden>
            <circle cx="24" cy="24" r="21" />
            <path d="M14.5 24.5 l6.5 6.5 l12.5 -13" />
          </svg>
          <p className={styles.text}>{WAKE_TEXT.caught}</p>
        </div>
      )}
      {kind === "surf" && (
        <div className={styles.card}>
          <p className={styles.text}>{WAKE_TEXT.surf}</p>
        </div>
      )}
      {kind === "diving" && <Subtitle text={WAKE_TEXT.diving} from={from} place="center" ring={false} pulse={1} />}
      {kind === "question" && <Subtitle text={WAKE_TEXT.question} from={from} place="center" />}
    </div>
  );
}
