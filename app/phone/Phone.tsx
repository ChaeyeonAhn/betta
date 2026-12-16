"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBetta } from "@/hooks/useBetta";
import { getPlayerId, shortTag } from "@/lib/playerId";
import { CALL_MS, CAUGHT_MS, DARK_MS, GROW_MS, OPEN_INTRO_MS, TAPS_PER_PLAYER, WAKE_TYPE_DELAY_MS, wakeTypedAfter, type ClientToServer, type Hello, type Steer } from "@/lib/protocol";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { unlockAudio } from "@/app/_components/sound";
import { useRoomPause } from "@/app/_components/pauseClock";
import { bloom, cardIn, crack, preloadChimes, shatter } from "@/app/_components/chimes";
import { BettaCard } from "./card/BettaCard";
import { TiltConsole } from "./controls/TiltConsole";
import { FakeFeed } from "./modes/FakeFeed";
import { LookAround } from "./LookAround";
import { Cell } from "./Cell";
import { Helper } from "./Helper";
import { StartGate } from "./StartGate";
import { AudioCheck } from "./AudioCheck";
import { Subtitle } from "@/app/screen/scenes/Subtitle";
import styles from "./phone.module.css";

export function Phone({ room, socketUrl }: { room: string; socketUrl: string | null }) {
  // ?debug=audio: a readout of the phone's sound over everything (AudioCheck).
  const [audioDebug, setAudioDebug] = useState(false);
  useEffect(() => setAudioDebug(new URLSearchParams(location.search).get("debug") === "audio"), []);
  // Paused (pauseClock sets html[data-frozen]): nothing here takes a touch, so nothing done meanwhile is lost.
  const view = <><PhoneView room={room} socketUrl={socketUrl} /><div className={styles.frozen} aria-hidden /></>;
  return audioDebug ? <>{view}<AudioCheck /></> : view;
}

function PhoneView({ room, socketUrl }: { room: string; socketUrl: string | null }) {
  // Nothing joins until the start screen's tap (sound, motion, then the room).
  const [started, setStarted] = useState(false);
  const start = useCallback(() => {
    setStarted(true);
    preloadChimes();
  }, []);

  // The id lives in localStorage, so it can only be read after mount.
  const [hello, setHello] = useState<Hello | null>(null);
  useEffect(() => {
    if (started) setHello({ role: "phone", room, playerId: getPlayerId() });
  }, [room, started]);
  // Taps in the feed unlock audio before the cell needs it.
  useEffect(unlockAudio, []);

  const { state, clockOffset, connected, rejected, socket } = useBetta(hello, socketUrl);
  const me = state?.players.find((p) => hello?.role === "phone" && p.id === hello.playerId);
  // The room's pause holds this phone too, on the same frame as the projection.
  useRoomPause(state);

  const sendFeed = useCallback(
    (batch: Parameters<ClientToServer["feed"]>[0]) => {
      const current = socket.current;
      if (!current?.connected) return;
      current.emit("feed", batch);
    },
    [socket],
  );
  const sendSteer = useCallback((steer: Steer) => socket.current?.emit("steer", steer), [socket]);
  // In the open tank, my betta meeting another (the server relays what the projection saw): a buzz, no sound.
  useEffect(() => {
    const connection = socket.current;
    if (!connection) return;
    const onMet = () => { navigator.vibrate?.(20); };
    connection.on("met", onMet);
    return () => { connection.off("met", onMet); };
  }, [hello, socket, socketUrl]);
  const cardDue = useAfter(me?.openUntil ?? null);
  // As the feed ends: "you're all caught up!", the way out to the water (FakeFeed), and the cell under it;
  // the betta shows here and on the projection at once (revealAt).
  const revealAt = me?.revealAt == null ? null : me.revealAt - clockOffset;
  const darkened = useAfter(revealAt === null ? null : revealAt - DARK_MS);
  // The feed only just ended: the growing up started over (admin `scene`), so the way out plays again.
  const justDone = revealAt !== null && Date.now() < revealAt - DARK_MS - CAUGHT_MS + JUST_DONE_MS;
  // The adult forming here and on the projection at once; then, after open, the card. Each rings once, as it happens.
  const grownAt = revealAt === null ? null : revealAt + GROW_MS;
  const grown = useAfter(grownAt);
  useOnArrival(grown, grownAt, bloom);
  useOnArrival(cardDue, me?.openUntil ?? null, cardArrived);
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

  if (!started) return <StartGate onStart={start} />;
  if (rejected) return <Centered>{rejected}</Centered>;
  if (!me || !state) return <Connecting />;

  const waiting = state.stage === "input" || state.stage === "born";
  // Done: the feed stays under "you're all caught up!" and leaves for the water
  // (FakeFeed), with the cell already waiting under it, so the cube's wire
  // lands on the cell's own and the water clears to it. The betta shows at revealAt.
  const cellUnder = waiting && me.done && me.slot !== null && me.genome
    ? <Cell key={`cell:${state.take}`} state={state} me={me} slot={me.slot} clockOffset={clockOffset} locked
        onPush={() => {}} onLook={() => {}} />
    : null;
  // Without a seat there is no cell to show: the water, until the grid.
  if (waiting && me.done && darkened) return <>{cellUnder ?? <LookAround />}</>;

  // Late arrivals do their own feed even after the shared round has advanced.
  if (me.phase === "input" || waiting) {
    return (<>
      {cellUnder}
      <FakeFeed
        key={`${state.roundId}:${me.id}:${state.take}`}
        storageKey={`betta-feed:${state.room}:${me.id}`}
        roundId={state.roundId}
        startedAt={me.feedStartedAt}
        called={called}
        diveFrom={state.stage === "input" ? state.stageAt - clockOffset : 0}
        under={!!cellUnder}
        clockOffset={clockOffset}
        done={me.done}
        justDone={justDone}
        connected={connected}
        send={sendFeed}
      />
    </>);
  }

  if (!connected) return <Connecting />;

  if (state.stage === "grid" && me.genome) {
    // Each tap cracks the glass, louder as it goes.
    const push = () => {
      socket.current?.emit("effort", { amount: 1 });
      crack(0.3 + 0.6 * Math.min(1, me.effort / TAPS_PER_PLAYER));
    };
    const beat = state.wake?.beat;
    // The glass waits for the wake: taps count from `go`, the moment the placeholder is out
    // (the projection and the phone's cell both ask "why not break it?").
    const locked = !!state.wake && beat !== "go";
    // Out of the cell (or never had one): help break the others'. The cell keeps
    // the key it had under the feed, so its canvas carries on into the grid (no flash).
    const view = me.broken || me.slot === null
      ? <Helper key={`helper:${state.take}`} state={state} me={me} clockOffset={clockOffset} onPush={locked ? () => {} : push}
          onHelp={(slot) => socket.current?.emit("help", { slot })} />
      : <Cell key={`cell:${state.take}`} state={state} me={me} slot={me.slot} clockOffset={clockOffset} locked={locked}
          onPush={push} onLook={(look) => socket.current?.emit("look", look)} />;
    return view;
  }

  if (state.stage === "open" && me.genome && cardDue) {
    return <BettaCard genome={me.genome} playerId={me.id} name={shortTag(me.id).slice(1)} stats={me.stats} />;
  }

  if (state.stage === "open" && me.genome) {
    return <TiltConsole key={state.take} onSteer={sendSteer} from={state.stageAt - clockOffset + OPEN_INTRO_MS} />;
  }

  // The lobby, and any moment in between: just the water to look around in.
  return <LookAround />;
}

/** The card arriving: its sound, and a buzz to look down. */
function cardArrived() {
  cardIn();
  navigator.vibrate?.([30, 60, 30, 60, 90]);
}

const CONNECTING = "connecting\u2026";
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

/** How soon after the feed's end a freshly mounted feed still plays its way out. */
const JUST_DONE_MS = 1500;

/** Calls `sound` when `due` turns true near `at`, not for a moment long past (a reload). */
function useOnArrival(due: boolean, at: number | null, sound: () => void) {
  const was = useRef(due);
  useEffect(() => {
    if (due && !was.current && at !== null && Date.now() - at < ARRIVAL_LATE_MS) sound();
    was.current = due;
  }, [due, at, sound]);
}
const ARRIVAL_LATE_MS = 1500;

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
