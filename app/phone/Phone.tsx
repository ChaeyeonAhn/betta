"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBetta } from "@/hooks/useBetta";
import { getPlayerId, shortTag } from "@/lib/playerId";
import { CALL_MS, DARK_MS, TAPS_PER_PLAYER, WAKE_TEXT, WAKE_TYPE_DELAY_MS, wakeTypedAfter, type ClientToServer, type Hello, type Steer } from "@/lib/protocol";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { unlockAudio } from "@/app/_components/sound";
import { crack, shatter } from "@/app/_components/chimes";
import { BettaCard } from "./card/BettaCard";
import { TiltConsole } from "./controls/TiltConsole";
import { FakeFeed } from "./modes/FakeFeed";
import { LookAround } from "./LookAround";
import { Cell } from "./Cell";
import { Helper } from "./Helper";
import { WakeModal } from "./WakeModal";
import { Subtitle } from "@/app/screen/scenes/Subtitle";
import styles from "./phone.module.css";

export function Phone({ room, socketUrl }: { room: string; socketUrl: string | null }) {
  // The id lives in localStorage, so it can only be read after mount.
  const [hello, setHello] = useState<Hello | null>(null);
  useEffect(() => setHello({ role: "phone", room, playerId: getPlayerId() }), [room]);
  // Taps in the feed unlock audio before the cell needs it.
  useEffect(unlockAudio, []);

  const { state, clockOffset, connected, rejected, socket } = useBetta(hello, socketUrl);
  const me = state?.players.find((p) => hello?.role === "phone" && p.id === hello.playerId);

  const sendFeed = useCallback(
    (batch: Parameters<ClientToServer["feed"]>[0]) => {
      const current = socket.current;
      if (!current?.connected) return;
      current.emit("feed", batch);
    },
    [socket],
  );
  const sendSteer = useCallback((steer: Steer) => socket.current?.emit("steer", steer), [socket]);
  const cardDue = useAfter(me?.openUntil ?? null);
  // The wake's question comes once the projection has typed its last line, and stays until tapped (once a round).
  const [answered, setAnswered] = useState<string | null>(null);
  const goAt = state?.stage === "grid" && state.wake?.beat === "go" ? state.wake.at - clockOffset : null;
  const askedAt = goAt === null ? null : goAt + wakeTypedAfter(WAKE_TEXT.go) + QUESTION_AFTER_MS;
  const asked = useAfter(askedAt);
  // As the feed ends: "you're all caught up!", then dark, then the betta shows here and on the projection at once.
  const revealAt = me?.revealAt == null ? null : me.revealAt - clockOffset;
  const darkened = useAfter(revealAt === null ? null : revealAt - DARK_MS);
  const revealed = useAfter(revealAt);
  // The input stage opens on the projection: the phones stay black for CALL_MS, then ring.
  const calledAt = state?.stage === "input" ? state.stageAt - clockOffset + CALL_MS : null;
  const called = useAfter(calledAt) || state?.stage !== "input";
  // My glass giving way, from my taps or a helper's.
  const broken = useRef(me?.broken);
  useEffect(() => {
    if (me?.broken && broken.current === false) {
      shatter();
      navigator.vibrate?.([30, 40, 60]);
    }
    broken.current = me?.broken;
  }, [me?.broken]);

  if (rejected) return <Centered>{rejected}</Centered>;
  if (!me || !state) return <Connecting />;

  const waiting = state.stage === "input" || state.stage === "born";
  // Done: the feed stays under "you're all caught up!" (FakeFeed shows it), then black, then the betta.
  if (waiting && me.done && darkened) {
    const veil = revealed ? null : <WakeModal kind="dark" />;
    // Without a seat there is no cell to show: the water, until the grid.
    return <>{me.slot === null || !me.genome
      ? <LookAround />
      : <Cell state={state} me={me} slot={me.slot} clockOffset={clockOffset} locked
          onPush={() => {}} onLook={() => {}} />}{veil}</>;
  }

  // Late arrivals do their own feed even after the shared round has advanced.
  if (me.phase === "input" || waiting) {
    return (
      <FakeFeed
        key={`${state.roundId}:${me.id}`}
        storageKey={`betta-feed:${state.room}:${me.id}`}
        roundId={state.roundId}
        startedAt={me.feedStartedAt}
        called={called}
        clockOffset={clockOffset}
        done={me.done}
        connected={connected}
        send={sendFeed}
      />
    );
  }

  if (!connected) return <Connecting />;

  if (state.stage === "grid" && me.genome) {
    // Each tap cracks the glass, louder as it goes.
    const push = () => {
      socket.current?.emit("effort", { amount: 1 });
      crack(0.3 + 0.6 * Math.min(1, me.effort / TAPS_PER_PLAYER));
    };
    const beat = state.wake?.beat;
    // The glass waits for the wake: until the question has been answered.
    const locked = !!state.wake && (beat !== "go" || answered !== state.roundId);
    const modal = beat === "go" && asked && answered !== state.roundId
        ? <WakeModal kind="question" from={askedAt ?? 0} onTap={() => {
            setAnswered(state.roundId);
            push();
            navigator.vibrate?.(8);
          }} />
        : null;
    // Out of the cell (or never had one): help break the others'.
    const view = me.broken || me.slot === null
      ? <Helper state={state} me={me} clockOffset={clockOffset} onPush={locked ? () => {} : push}
          onHelp={(slot) => socket.current?.emit("help", { slot })} />
      : <Cell state={state} me={me} slot={me.slot} clockOffset={clockOffset} locked={locked}
          onPush={push} onLook={(look) => socket.current?.emit("look", look)} />;
    return <>{view}{modal}</>;
  }

  if (state.stage === "open" && me.genome && cardDue) {
    return <BettaCard genome={me.genome} playerId={me.id} name={shortTag(me.id).slice(1)} stats={me.stats} />;
  }

  if (state.stage === "open" && me.genome) {
    return <TiltConsole onSteer={sendSteer} />;
  }

  // The lobby, and any moment in between: just the water to look around in.
  return <LookAround />;
}

/** After the projection's last line is typed, the phone waits this long before asking. */
const QUESTION_AFTER_MS = 2500;

const CONNECTING = "connecting to the tank";
/** Each round of the loader: typed, held, faded, then typed again. */
const CONNECTING_HOLD_MS = wakeTypedAfter(CONNECTING) - WAKE_TYPE_DELAY_MS + 1800;
const CONNECTING_CYCLE_MS = CONNECTING_HOLD_MS + 900 + 500;

/** The loading screen: the wake's typed box, over and over, until the tank answers. */
function Connecting() {
  const [from, setFrom] = useState(() => Date.now());
  useEffect(() => {
    const timer = setTimeout(() => setFrom(Date.now()), from + CONNECTING_CYCLE_MS - Date.now());
    return () => clearTimeout(timer);
  }, [from]);
  return (
    <main className={styles.root}>
      <WaterBackdrop />
      {/* Starts typing at once, not after the wake's pause. */}
      <Subtitle key={from} text={CONNECTING} from={from - WAKE_TYPE_DELAY_MS + 300} hold={CONNECTING_HOLD_MS + WAKE_TYPE_DELAY_MS}
        place="center" ring={false} />
    </main>
  );
}

function Centered({ children, dim }: { children: React.ReactNode; dim?: boolean }) {
  return (
    <main className={styles.root}>
      <WaterBackdrop />
      <div className={`${styles.message} ${dim ? styles.dim : ""}`}>{children}</div>
    </main>
  );
}

/** True once Date.now() passes `at` (epoch ms); re-renders at that moment. */
function useAfter(at: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (at === null) return;
    const wait = at - Date.now();
    if (wait <= 0) {
      setNow(Date.now());
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), wait + 50);
    return () => clearTimeout(timer);
  }, [at]);
  return at !== null && now >= at;
}
