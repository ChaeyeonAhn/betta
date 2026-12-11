"use client";

// The phone stepping aside for the projection, in words.
//   caught    as the feed ends: "you're all caught up!", a modal that can't be closed
//   diving    black with "diving…" typed, erased and typed again in its box (the loading motion), while the projection dives (before the phone rings)
//   surf      after the name: "surf through the app!" (taps don't close it; it goes by itself)
// Words only explain; an action's icon comes when it is due (Cell's hint).

import { Subtitle } from "@/app/screen/scenes/Subtitle";
import { WAKE_TEXT } from "@/lib/protocol";
import styles from "./WakeModal.module.css";

/** The must-read modal ("surf through the app!") stays this long and ignores taps. */
export const MODAL_HOLD_MS = 5000;
/** "diving…" rests this long once typed, then is erased and typed again. */
const DIVING_REST_MS = 1000;

export function WakeModal({ kind, onTap, from = 0, instant = false }: {
  kind: "caught" | "diving" | "surf";
  /** Shown at once, with no fade in ("diving…" before the phone rings, so nothing under it shows through). */
  instant?: boolean;
  onTap?: () => void;
  /** diving: local epoch ms the line began, for its typing. */
  from?: number;
}) {
  const label = WAKE_TEXT[kind];
  return (
    <div className={styles.root} data-kind={kind} data-instant={instant} role="dialog" aria-modal aria-label={label} onPointerUp={onTap}>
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
      {kind === "diving" && <Subtitle text={WAKE_TEXT.diving} from={from} place="center" ring={false} loop={DIVING_REST_MS} />}
    </div>
  );
}
