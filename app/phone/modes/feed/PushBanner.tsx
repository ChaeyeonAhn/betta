"use client";

// A notification as the phone's own push banner: frosted grey, the app's mark,
// "Bettagram · now", the line. A tap opens it (FakeFeed's "tap"); flicking it
// up clears it (its "ignore", what the × used to be). Short pulls spring back.

import { useRef, useState } from "react";
import { BettagramMark } from "./icons";
import styles from "./Insta.module.css";

/** Movement under this is a tap, not a drag. */
const TAP_SLOP = 8;
/** Pulled up this far, or flicked up this fast (px/ms), it goes. */
const DISMISS_PX = 40;
const DISMISS_SPEED = 0.5;
const LEAVE_MS = 180;

export function PushBanner({ text, onTap, onDismiss }: { text: string; onTap: () => void; onDismiss: () => void }) {
  const drag = useRef<{ y: number; at: number; moved: boolean; dy: number } | null>(null);
  const [dy, setDy] = useState(0);
  const [leaving, setLeaving] = useState(false);
  // While held it follows the finger without easing; let go, it eases back or away.
  const [held, setHeld] = useState(false);
  // A tap opens it on `click`, not on pointerup: a sheet opened on pointerup would
  // catch the click the browser sends right after and close at once. A drag eats its click.
  const dragged = useRef(false);

  const end = (clientY: number) => {
    const d = drag.current;
    drag.current = null;
    setHeld(false);
    if (!d || leaving) return;
    dragged.current = d.moved;
    if (!d.moved) {
      setDy(0);
      return;
    }
    const pull = Math.min(0, clientY - d.y);
    const speed = pull / Math.max(1, performance.now() - d.at);
    if (pull < -DISMISS_PX || speed < -DISMISS_SPEED) {
      setLeaving(true);
      setTimeout(onDismiss, LEAVE_MS);
    } else {
      setDy(0);
    }
  };

  return (
    <div
      className={styles.push}
      role="button"
      tabIndex={0}
      data-leaving={leaving}
      data-held={held}
      style={{ transform: leaving ? "translateY(-140%)" : `translateY(${dy}px)` }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { y: event.clientY, at: performance.now(), moved: false, dy: 0 };
        setHeld(true);
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d) return;
        const move = event.clientY - d.y;
        if (!d.moved && Math.abs(move) < TAP_SLOP) return;
        d.moved = true;
        // Up follows the finger; down only gives a little.
        setDy(move < 0 ? move : Math.min(10, move * 0.25));
      }}
      onPointerUp={(event) => end(event.clientY)}
      onPointerCancel={() => { drag.current = null; setHeld(false); setDy(0); }}
      onClick={() => {
        if (dragged.current || leaving) {
          dragged.current = false;
          return;
        }
        onTap();
      }}
      onKeyDown={(event) => { if (event.key === "Enter") onTap(); }}
    >
      <span className={styles.pushIcon}><BettagramMark size={38} /></span>
      <span className={styles.pushText}>
        <span className={styles.pushHead}><b>Bettagram</b><span>now</span></span>
        <span className={styles.pushBody}>{text}</span>
      </span>
    </div>
  );
}
