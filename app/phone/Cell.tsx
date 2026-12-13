"use client";

// This visitor's own cell, from the end of their feed until it breaks.
//
// Until the grid's `enter` beat the camera waits outside, facing the cell: the
// betta shows there at `revealAt` (a grey fry before), the very moment the
// projection shows it, both in the visitor's neon colour. Until the room's fill
// (born) it is the only cell there; the neighbours and the placeholders come
// in with the fill, at the same moments as on the projection. In `enter` the
// camera swims in and turns to face the room; from then on the phone is the
// betta, inside its cell, and the visitor turns the phone (or drags) to look
// around at the cells beside, above and behind, the projection's own grid.
// Where the phone looks goes to the projection (the cell shakes there), and
// looking around long enough in the wake cracks the glass by itself. Once
// `locked` lifts (go), "why not break it?" is typed in the middle, as on the
// projection, and a tap, a shake, or looking around (counted on the
// server, LOOK_PUSH_DEG) pushes on the front glass, which cracks; nothing on
// the screen says so. Once it breaks, the phone becomes the Helper.

import { useEffect, useMemo, useRef, useState } from "react";
import { Hint } from "@/app/_components/Hint";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { BettaVisual } from "@/app/screen/scenes/BettaCanvas";
import { createGridLayout } from "@/app/screen/scenes/gridLayout";
import { GridTank } from "@/app/screen/scenes/GridTank";
import { Subtitle } from "@/app/screen/scenes/Subtitle";
import { ENTER_DELAY_MS, ENTER_MS, escapeFrom, growIcons, neonColor, useRevealed } from "@/app/screen/scenes/wake";
import { GROW_MS, REVEAL_GLOW_MS, TAPS_PER_PLAYER, WAKE_TEXT, wakeTypedAfter, type Look, type PlayerView, type SessionState } from "@/lib/protocol";
import { crack } from "@/app/_components/chimes";
import styles from "./Cell.module.css";
import { useDeviceLook } from "./useDeviceLook";
import { useShake } from "./useShake";
import { useTurnBubbles } from "./useTurnBubbles";

/** How often the look goes to the server, and how far it has to move to be sent. */
const LOOK_SEND_MS = 100;
const LOOK_SEND_DEG = 0.5;
/** "look around." stays this long once typed. */
const LOOK_TEXT_HOLD_MS = 5000;
/** "why not break it?" (go) stays this long once typed. */
const QUESTION_TEXT_HOLD_MS = 5000;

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
  const myColor = neonColor(state.roundId, slot, me.neon);
  // Growing up: the icons circle the fry from revealAt, then the adult and the neon.
  const growFrom = me.revealAt === null ? null : me.revealAt - clockOffset;
  const grow = growFrom === null || walls ? undefined : { from: growFrom, kinds: growIcons(me.stats) };
  const glowFrom = growFrom === null ? Infinity : growFrom + GROW_MS;
  const glow = { color: myColor, from: glowFrom, until: glowFrom + REVEAL_GLOW_MS };
  // Mine alone until the fill; then everyone, and the placeholders on the fill's clock.
  const alone = state.stage === "input";
  const fillStart = state.stage === "born" && state.fillAt !== null ? state.fillAt - clockOffset : null;
  const bettas = state.players.flatMap((player) =>
    player.slot !== null && player.slot < layout.slots.length && (!alone || player.id === me.id)
      ? [{
          id: player.id, genome: revealed.has(player.id) ? player.genome : null, slot: player.slot,
          effort: player.effort, broken: player.broken, helping: player.helping,
          glow: player.id === me.id ? glow : undefined,
          grow: player.id === me.id ? grow : undefined,
        }]
      : []);

  // Outside until the grid's `enter`, swimming in during it, inside after (or for anyone who arrives later).
  const enterAt = !walls ? Infinity : beat === "enter" ? wakeAt + ENTER_DELAY_MS : null;
  const inside = useInside(enterAt);

  const tappable = walls && !locked;
  const push = () => {
    onPush();
    navigator.vibrate?.(8); // Android only; iOS Safari ignores it
  };
  const { look, handlers, recenter } = useDeviceLook({ onTap: tappable ? push : undefined });
  useShake(push, tappable);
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

  // An icon only while the room is asked to look around (never a tapping finger).
  // Breaking out gets no nudge: tapping, shaking and looking around all push.
  const hint = inside && beat === "look" ? "turn" : null;

  // My own glass: it breaks at TAPS_PER_PLAYER, from my taps and anyone helping.
  const share = Math.min(1, me.effort / TAPS_PER_PLAYER);

  return (
    <main className={styles.root} {...handlers}>
      <BettaVisual fallback={<WaterBackdrop deep />}>
        <GridTank
          players={bettas}
          layout={layout}
          full={walls}
          fillStart={fillStart}
          pov={{ slot, id: me.id, effort: me.effort, look, enterAt }}
          escapeFrom={escapeFrom(wake, clockOffset)}
        />
      </BettaVisual>
      {beat === "look" && <Subtitle key={wakeAt} text={WAKE_TEXT.look} from={wakeAt}
        hold={wakeTypedAfter(WAKE_TEXT.look) + LOOK_TEXT_HOLD_MS} place="center" />}
      {/* The projection's question, here too, on the same thud a letter and the same clock. */}
      {beat === "go" && <Subtitle key={wakeAt} text={WAKE_TEXT.question} from={wakeAt}
        hold={wakeTypedAfter(WAKE_TEXT.question) + QUESTION_TEXT_HOLD_MS} place="center" voice="thud" />}
      {hint && <Hint kind={hint} size={64} className={styles.hint} />}
      {tappable && (
        <div className={styles.gauge}>
          <div className={styles.fill} style={{ width: `${share * 100}%` }} />
        </div>
      )}
    </main>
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
