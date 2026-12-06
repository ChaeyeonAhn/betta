"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BettaShape } from "@/app/_components/BettaShape";
import { iconAspect, iconUrl } from "@/app/_components/surfaceIconImages";
import { Hint } from "@/app/_components/Hint";
import { GROW_MS, REVEAL_GLOW_MS, WAKE_TEXT, wakeTypedAfter, type Look, type PlayerView, type SessionState } from "@/lib/protocol";
import { BettaVisual } from "./BettaCanvas";
import styles from "./Grid.module.css";
import { createGridLayout, type GridHandoff } from "./gridLayout";
import { crackLines } from "./cracks";
import { REACTION_MS, type GridReactionEvent } from "./GridReaction";
import { FRY_GENOME, GridTank } from "./GridTank";
import { Subtitle } from "./Subtitle";
import { DIVE_REVEAL_MS } from "@/app/_components/waterEntry";
import { escapeFrom as escapeStart, growIcons, neonColor, useRevealed } from "./wake";

/** The wake's one line on the projection stays this long after it is typed, then fades and the tap icon comes. */
const GO_LINE_HOLD_MS = 8000;

/**
 * Creation, the fill and the walls, on one WebGL tank. During the handoff to
 * the open tank, the last lattice fades over the freed fish.
 * `clockOffset`: server time minus this device's, for the fill clock.
 */
export function Grid({ state, leaving = false, reactions, clockOffset = 0, handoff, looks, ortho = false }: {
  state: SessionState;
  leaving?: boolean;
  reactions?: GridReactionEvent[];
  clockOffset?: number;
  handoff?: GridHandoff;
  /** Grid stage: where each visitor's phone looks (Screen.tsx fills it from `look`). */
  looks?: ReadonlyMap<string, Look>;
  /** Through an orthographic camera (`O` on /screen). */
  ortho?: boolean;
}) {
  const walls = state.stage === "grid";
  // The wake: its beat on this screen's clock, how hard the view trembles, the neon, the one line.
  const wake = walls ? state.wake : null;
  const beat = wake?.beat;
  const wakeAt = wake ? wake.at - clockOffset : 0;
  const goHold = wakeTypedAfter(WAKE_TEXT.go) + GO_LINE_HOLD_MS;
  const escapeFrom = escapeStart(wake, clockOffset);
  const pressure = useRef(0);
  pressure.current = beat === "look" ? 0.35 + 0.65 * (wake?.pressure ?? 0) : beat === "escape" ? 1 : 0;
  const shake = useMemo(() => () => pressure.current, []);
  // A betta stays a grey fry until its reveal, when its cell glows in its visitor's colour (as their phone does).
  const revealed = useRevealed(state.players, clockOffset);
  const tapReady = useReached(beat === "go" ? wakeAt + goHold : null);
  const hint = !walls || leaving ? null
    : !wake || (beat === "go" && tapReady) ? "tap"
    : beat === "look" || beat === "escape" ? "turn"
    : null;
  const fillStart = state.fillAt === null ? null : state.fillAt - clockOffset;
  // As the dive's water clears, the cages come one by one into the deep (input only).
  const buildStart = state.stage === "input" ? state.stageAt - clockOffset + DIVE_REVEAL_MS : null;
  const layout = useMemo(() => createGridLayout(state.gridSize), [state.gridSize]);
  const { slots, side } = layout;
  const bettas = state.players.flatMap((player) =>
    player.slot !== null && player.slot < slots.length
      ? [{
          ...player,
          slot: player.slot,
          genome: revealed.has(player.id) ? player.genome : null,
          // Its icons circle the fry as it grows; the adult and the neon come at the end of it.
          grow: player.revealAt === null || walls || leaving ? undefined
            : { from: player.revealAt - clockOffset, kinds: growIcons(player.stats) },
          glow: player.revealAt === null ? undefined : {
            color: neonColor(state.roundId, player.slot),
            from: player.revealAt - clockOffset + GROW_MS,
            until: player.revealAt - clockOffset + GROW_MS + REVEAL_GLOW_MS,
          },
        }]
      : []);

  return (
    <section className={styles.root} data-leaving={leaving}>
      <BettaVisual fallback={leaving ? null : slots.map(({ x, y }, i) => {
        const player = bettas.find((p) => p.slot === i);
        return (
          <div
            key={i}
            className={`${styles.cell} ${styles.fallback}`} data-occupied={!!player}
            style={{ left: x - side / 2, top: y - side / 2, width: side, height: side }}
          >
            {player && (
              <>
                <div className={styles.fallbackFish} data-fry={!player.genome}>
                  <BettaShape genome={player.genome ?? FRY_GENOME} size={side * 0.78} />
                </div>
                {walls && !player.broken && <Cracks player={player} side={side} />}
                {reactions?.filter(({ playerId }) => playerId === player.id).map((reaction) => (
                  <FallbackReaction key={reaction.id} reaction={reaction} side={side} />
                ))}
              </>
            )}
          </div>
        );
      })}>
        <GridTank players={bettas} layout={layout} reactions={reactions} leaving={leaving}
          fillStart={fillStart} full={walls || leaving} handoff={handoff}
          looks={walls && !leaving ? looks : undefined} shake={walls && !leaving ? shake : undefined} escapeFrom={escapeFrom}
          buildStart={buildStart} ortho={ortho} />
      </BettaVisual>

      {hint && (
        <footer className={styles.footer}>
          <Hint kind={hint} size={64} className={styles.hint} />
        </footer>
      )}
      {beat === "go" && !leaving && <Subtitle key={`${state.roundId}:go`} text={WAKE_TEXT.go} from={wakeAt} hold={goHold} place="middle" />}
    </section>
  );
}

function FallbackReaction({ reaction, side }: { reaction: GridReactionEvent; side: number }) {
  const [elapsed] = useState(() => performance.now() - reaction.at);
  if (elapsed >= REACTION_MS) return null;
  const width = Math.round(side * 0.15);
  return (
    <img
      className={styles.fallbackReaction}
      src={iconUrl(reaction.kind)}
      alt=""
      width={width}
      height={Math.round(width / iconAspect(reaction.kind))}
      style={{
        left: `${50 + (reaction.id % 3 - 1) * 10}%`,
        animationDelay: `-${elapsed}ms`,
        animationDuration: `${REACTION_MS}ms`,
      }}
    />
  );
}

/** Without WebGL: crack lines that grow with this player's taps (cracks.ts; the 3D tank draws the same ones on its glass, so they shake with it). */
function Cracks({ player, side }: { player: PlayerView; side: number }) {
  const lines = crackLines(player.id, player.effort);
  if (!lines.length) return null;
  return (
    <svg className={styles.cracks} width={side} height={side} aria-hidden>
      {lines.map((line) => {
        const d = line.map(([x, y], k) => `${k ? "L" : "M"} ${(x * side).toFixed(1)} ${(y * side).toFixed(1)}`).join(" ");
        return <path key={d} d={d} fill="none" stroke="#e8e8e8" strokeWidth={1} strokeOpacity={0.7} />;
      })}
    </svg>
  );
}

/** True once Date.now() reaches `at` (local epoch ms); false while `at` is null. */
function useReached(at: number | null) {
  const [reached, setReached] = useState<number | null>(null);
  useEffect(() => {
    if (at === null) return;
    const timer = setTimeout(() => setReached(at), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [at]);
  return at !== null && reached === at;
}
