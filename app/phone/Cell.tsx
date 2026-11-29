"use client";

// This visitor's own cell, from the end of their feed until it breaks.
//
// Until the grid's `enter` beat the camera waits outside, facing the cell: the
// betta shows there at `revealAt` (a grey fry before), the very moment the
// projection shows it, both in the visitor's neon colour. In `enter` the
// camera swims in and turns to face the room; from then on the phone is the
// betta, inside its cell, and the visitor turns the phone (or drags) to look
// around at the cells beside, above and behind, the projection's own grid.
// Where the phone looks goes to the projection (the cell shakes there), and
// looking around long enough in the wake cracks the glass by itself. Once
// `locked` lifts, a tap pushes on the front glass, which cracks; once it
// breaks, the phone becomes the Helper.

import { useEffect, useMemo, useRef, useState } from "react";
import { crack } from "@/app/_components/chimes";
import { Hint } from "@/app/_components/Hint";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { BettaVisual } from "@/app/screen/scenes/BettaCanvas";
import { createGridLayout } from "@/app/screen/scenes/gridLayout";
import { GridTank } from "@/app/screen/scenes/GridTank";
import { ENTER_DELAY_MS, ENTER_MS, escapeFrom, neonColor, useRevealed } from "@/app/screen/scenes/wake";
import { REVEAL_GLOW_MS, TAPS_PER_PLAYER, WAKE_TEXT, type Look, type PlayerView, type SessionState } from "@/lib/protocol";
import styles from "./Cell.module.css";
import { useDeviceLook } from "./useDeviceLook";
import { useTurnBubbles } from "./useTurnBubbles";

/** How often the look goes to the server, and how far it has to move to be sent. */
const LOOK_SEND_MS = 100;
const LOOK_SEND_DEG = 0.5;

export function Cell({ state, me, slot, clockOffset, locked, onPush, onLook }: {
  state: SessionState;
  me: PlayerView;
  slot: number;
  /** Server time minus this phone's. */
  clockOffset: number;
  /** The glass doesn't take taps yet (the wake, or before the grid). */
  locked: boolean;
  onPush: () => void;
  onLook: (look: Look) => void;
}) {
  const layout = useMemo(() => createGridLayout(state.gridSize), [state.gridSize]);
  const walls = state.stage === "grid";
  const wake = walls ? state.wake : null;
  const beat = wake?.beat;
  const wakeAt = wake ? wake.at - clockOffset : 0;
  // Everyone's betta, mine included, stays a grey fry until its reveal.
  const revealed = useRevealed(state.players, clockOffset);
  const myColor = neonColor(state.roundId, slot);
  const glowFrom = me.revealAt === null ? Infinity : me.revealAt - clockOffset;
  const glow = { color: myColor, from: glowFrom, until: glowFrom + REVEAL_GLOW_MS };
  const bettas = state.players.flatMap((player) =>
    player.slot !== null && player.slot < layout.slots.length
      ? [{
          id: player.id, genome: revealed.has(player.id) ? player.genome : null, slot: player.slot,
          effort: player.effort, broken: player.broken, helping: player.helping,
          glow: player.id === me.id ? glow : undefined,
        }]
      : []);

  // Outside until the grid's `enter`, swimming in during it, inside after (or for anyone who arrives later).
  const enterAt = !walls ? Infinity : beat === "enter" ? wakeAt + ENTER_DELAY_MS : null;
  const inside = useInside(enterAt);

  const tappable = walls && !locked;
  const { look, handlers, needsTap, recenter } = useDeviceLook({
    onTap: tappable ? () => {
      onPush();
      navigator.vibrate?.(8); // Android only; iOS Safari ignores it
    } : undefined,
  });
  useTurnBubbles(look);

  // Having swum in and turned round, the visitor faces the room: that is straight ahead.
  const wasInside = useRef(inside);
  const recentre = useRef(recenter);
  recentre.current = recenter;
  useEffect(() => {
    if (inside && !wasInside.current) recentre.current();
    wasInside.current = inside;
  }, [inside]);

  const sendLook = useRef(onLook);
  sendLook.current = onLook;
  useEffect(() => {
    if (!walls) return;
    let sent: Look | null = null;
    const timer = setInterval(() => {
      const now = look.current;
      if (sent && Math.abs(now.yaw - sent.yaw) + Math.abs(now.pitch - sent.pitch) < LOOK_SEND_DEG) return;
      sent = { ...now };
      sendLook.current(sent);
    }, LOOK_SEND_MS);
    return () => clearInterval(timer);
  }, [walls, look]);

  // Looking around cracked the glass on its own: feel it and hear it.
  const stirred = useRef(me.stirred);
  useEffect(() => {
    if (me.stirred && !stirred.current) {
      navigator.vibrate?.([14, 50, 26]);
      crack();
    }
    stirred.current = me.stirred;
  }, [me.stirred]);

  // An icon only when its action is due: turn while looking around (tap first, if the sensor needs it), tap once the glass takes taps.
  const hint = !inside ? null
    : tappable ? "tap"
    : beat === "look" || beat === "escape" ? (needsTap ? "tap" : "turn")
    : null;

  // My own glass: it breaks at TAPS_PER_PLAYER, from my taps and anyone helping.
  const share = Math.min(1, me.effort / TAPS_PER_PLAYER);

  return (
    <main className={styles.root} {...handlers}>
      <BettaVisual fallback={<WaterBackdrop />}>
        <GridTank
          players={bettas}
          layout={layout}
          full
          pov={{ slot, id: me.id, effort: me.effort, look, enterAt }}
          escapeFrom={escapeFrom(wake, clockOffset)}
        />
      </BettaVisual>
      {revealed.has(me.id) && Date.now() < glow.until && <EdgeGlow key={glowFrom} from={glowFrom} color={myColor} />}
      {beat === "look" && <p key={wakeAt} className={styles.say}>{WAKE_TEXT.look}</p>}
      {hint && <Hint kind={hint} size={64} className={styles.hint} />}
      {tappable && (
        <div className={styles.gauge}>
          <div className={styles.fill} style={{ width: `${share * 100}%` }} />
        </div>
      )}
    </main>
  );
}

/** The phone's edges in the visitor's neon colour, from `from` for REVEAL_GLOW_MS (joined late: partway through). */
function EdgeGlow({ from, color }: { from: number; color: string }) {
  const [delay] = useState(() => Math.min(0, from - Date.now()));
  return (
    <div className={styles.neon} style={{
      "--neon": color,
      animationDuration: `${REVEAL_GLOW_MS}ms`,
      animationDelay: `${delay}ms`,
    } as React.CSSProperties} />
  );
}

/** Whether the camera is in its cell: `enterAt` null = already; Infinity = not yet; else once it has swum in. */
function useInside(enterAt: number | null) {
  const done = enterAt === null ? null : enterAt + ENTER_MS;
  const [reached, setReached] = useState<number | null>(null);
  useEffect(() => {
    if (done === null || !Number.isFinite(done)) return;
    const timer = setTimeout(() => setReached(done), Math.max(0, done - Date.now()));
    return () => clearTimeout(timer);
  }, [done]);
  return done === null || reached === done;
}
