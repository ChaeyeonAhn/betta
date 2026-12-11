"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBetta } from "@/hooks/useBetta";
import { creak, release } from "@/app/_components/chimes";
import { preloadEnsemble, setGrand, setLevels, startEnsemble, stopEnsemble, VOICES, type Voice } from "@/app/_components/ensemble";
import type { AdminCommand, Hello, Look, Reaction, SessionState } from "@/lib/protocol";
import { ProjectionControls } from "./ProjectionControls";
import { Landing } from "./Landing";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { WATER_ENTRY_MS, WATER_ENTRY_REDUCED_MS, type WaterEntry } from "@/app/_components/waterEntry";
import { Grid } from "./scenes/Grid";
import { preloadGridReactions, REACTION_MS, type GridReactionEvent } from "./scenes/GridReaction";
import { Open } from "./scenes/Open";
import { STAGE_H, STAGE_W, type GridHandoff } from "./scenes/gridLayout";
import { useAmbience } from "./useAmbience";
import { useWakeAudio } from "./useWakeAudio";
import styles from "./screen.module.css";

const GRID_FADE_MS = 2200;
/** The music's fades (s): an instrument coming in, and going out. */
const MUSIC_FADE_IN_S = 4;
const MUSIC_FADE_OUT_S = 6;
/**
 * The room's music by scene (ensemble.ts): which instruments play, and how long
 * after the scene starts each comes in (ms), so it grows as the work goes on.
 */
const MUSIC: Record<"zoom" | "break" | "open", Partial<Record<Voice, number>>> = {
  zoom: { piano: 0 },
  break: { piano: 0, strings: 0 },
  open: { piano: 0, strings: 0, harp: 6000, bass: 12000 },
};
/**
 * The open tank swells: each instrument comes in at OPEN_START of its level,
 * and once all are in (OPEN_SWELL_AFTER ms) the whole of it grows to full over OPEN_SWELL_S.
 */
const OPEN_START = 0.6;
const OPEN_SWELL_AFTER = 16_000;
const OPEN_SWELL_S = 40;
const MAX_REACTIONS = 240;
/** A phone turning this many degrees between two samples makes its cell creak; one creak at a time in the room. */
const CREAK_DEG = 12;
const CREAK_GAP_MS = 320;

type Props = {
  room: string;
  adminKey?: string;
  socketUrl: string | null;
};

// Admin keys (not shown anywhere): Space or → = next stage, Shift+Space = skip to born,
// R = reset, X = drop disconnected phones, P = open or close the setup panel (ProjectionControls).
export function Screen({ room, adminKey, socketUrl }: Props) {
  const hello = useMemo<Hello>(() => ({ role: "screen", room, adminKey }), [room, adminKey]);
  const { state, clockOffset, connected, socket } = useBetta(hello, socketUrl);
  const [diveArmed, setDiveArmed] = useState(false);
  const onDiveEnd = useCallback(() => setDiveArmed(false), []);
  const frame = useRef<HTMLDivElement>(null);
  const [reactions, setReactions] = useState<GridReactionEvent[]>([]);
  const nextReactionId = useRef(0);
  useEffect(preloadGridReactions, []);

  useEffect(() => {
    const connection = socket.current;
    if (!connection) return;
    const receive = (event: Reaction) => {
      const reaction = { ...event, id: nextReactionId.current++, at: performance.now() };
      setReactions((recent) => [
        ...recent.filter(({ at }) => reaction.at - at < REACTION_MS).slice(1 - MAX_REACTIONS),
        reaction,
      ]);
    };
    const clear = () => setReactions([]);
    connection.on("reaction", receive);
    connection.on("disconnect", clear);
    return () => {
      connection.off("reaction", receive);
      connection.off("disconnect", clear);
    };
  }, [hello, socket, socketUrl]);

  const oldestReaction = reactions[0];
  useEffect(() => {
    if (!oldestReaction) return;
    const timer = setTimeout(() => {
      const now = performance.now();
      setReactions((recent) => recent.filter(({ at }) => now - at < REACTION_MS));
    }, Math.ceil(oldestReaction.at + REACTION_MS - performance.now()));
    return () => clearTimeout(timer);
  }, [oldestReaction]);
  // The tank hum runs under every stage from the lobby on, except the open tank: there the ensemble is enough.
  useAmbience(state?.stage !== "open");
  useWakeAudio(state, clockOffset);
  // The music is the room's, not the phones'. Silent through the feed; the piano comes in as
  // the camera pulls back over the filling grid (born, from fillAt); all of it fades out as each
  // phone swims into its own cell and looks around; the piano and strings come back as the
  // glass breaks (escape, go); and for the open tank harp and bass join them, on the open tank's
  // own progression (setGrand), the whole swelling slowly to full. A reset stops it.
  const musicRunning = !!state && state.stage !== "lobby" && state.stage !== "input";
  const beat = state?.stage === "grid" ? state.wake?.beat : undefined;
  const scene = state?.stage === "born" && state.fillAt !== null ? "zoom"
    : state?.stage === "grid" && (beat === "escape" || beat === "go") ? "break"
    : state?.stage === "open" ? "open"
    : null;
  useEffect(() => { preloadEnsemble(); }, []);
  useEffect(() => {
    if (musicRunning) startEnsemble();
    else stopEnsemble();
  }, [musicRunning]);
  useEffect(() => {
    const playing = scene ? MUSIC[scene] : {};
    const open = scene === "open";
    setGrand(open);
    const out = Object.fromEntries(VOICES.filter((voice) => !(voice in playing)).map((voice) => [voice, 0]));
    setLevels(out, MUSIC_FADE_OUT_S);
    const timers = Object.entries(playing).map(([voice, after]) =>
      setTimeout(() => setLevels({ [voice]: open ? OPEN_START : 1 }, MUSIC_FADE_IN_S), after));
    if (open) {
      timers.push(setTimeout(() => setLevels(Object.fromEntries(Object.keys(playing).map((voice) => [voice, 1])), OPEN_SWELL_S),
        OPEN_SWELL_AFTER));
    }
    return () => timers.forEach(clearTimeout);
  }, [scene]);

  // Grid stage: where each phone looks, for its cell to shake; a hard turn creaks.
  const looks = useRef(new Map<string, Look>());
  useEffect(() => {
    const connection = socket.current;
    if (!connection) return;
    let creakAt = 0;
    const receive = ({ playerId, yaw, pitch }: Look & { playerId: string }) => {
      const prev = looks.current.get(playerId);
      looks.current.set(playerId, { yaw, pitch });
      if (!prev) return;
      const turn = Math.abs(yaw - prev.yaw) + Math.abs(pitch - prev.pitch);
      const now = performance.now();
      if (turn < CREAK_DEG || turn > 90 || now - creakAt < CREAK_GAP_MS) return;
      creakAt = now;
      creak(Math.min(1, (turn - CREAK_DEG) / 30));
    };
    connection.on("look", receive);
    return () => { connection.off("look", receive); };
  }, [hello, socket, socketUrl]);

  useEffect(() => {
    // A fresh connected lobby snapshot arms the next dive. Reconnecting alone
    // must not arm it from useBetta's retained, potentially stale snapshot.
    if (state?.stage === "lobby" && socket.current?.connected) setDiveArmed(true);
    else if (state?.stage !== "input") setDiveArmed(false);
  }, [state, socket]);

  useEffect(() => {
    if (!connected) setDiveArmed(false);
  }, [connected]);

  useEffect(() => {
    const send = (command: AdminCommand) => socket.current?.emit("admin", command);
    // By physical key (event.code), so a Korean (or any other) input mode doesn't turn R into ㄱ.
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const advance = event.code === "Space" || event.code === "ArrowRight";
      // A control in the setup panel keeps focus after a click. Space and → still advance (and
      // let go of it, so its keyup can't press "Initial setup"); the arrow and letter keys stay its own.
      const control = event.target instanceof HTMLElement ? event.target.closest("input, button, summary") : null;
      if (control) {
        if (event.code !== "Space") return;
        (control as HTMLElement).blur();
      }
      if (event.code === "Space" && event.shiftKey && state?.stage === "input") send({ cmd: "goto", stage: "born" });
      else if (advance) send({ cmd: "next" });
      else if (event.code === "KeyR") send({ cmd: "reset" });
      else if (event.code === "KeyX") send({ cmd: "prune" });
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [socket, state?.stage]);

  const players = state?.players ?? [];
  const online = players.filter((p) => p.connected).length;
  // One person icon per player on the landing pool; null until the first snapshot.
  const floaters = useMemo(
    () => (state ? state.players.map(({ id, connected }) => ({ id, connected })) : null),
    [state],
  );
  const stage = state?.stage;
  const diving = stage === "input" && connected && diveArmed;
  // Until the first snapshot arrives the screen shows the lobby, not a black frame.
  const lobby = !state || stage === "lobby";
  const entry: WaterEntry = lobby ? "lobby" : "diving";
  const caged = stage === "input" || stage === "born" || stage === "grid";
  // When the walls come down, the same grid (same canvas, so nothing reloads)
  // stays as it was over the open tank until that tank has drawn its first
  // frame with every betta where the grid showed it; then the grid's water
  // goes, its bettas hand over and the cages fade away.
  const lastGrid = useRef<SessionState | null>(null);
  if (stage === "grid" && state) lastGrid.current = state;
  const handoff = useRef<GridHandoff>(new Map());
  const [openReady, setOpenReady] = useState(false);
  const onOpenReady = useCallback(() => setOpenReady(true), []);
  const [faded, setFaded] = useState(false);
  const leaving = stage === "open" && !faded && lastGrid.current?.roundId === state?.roundId ? lastGrid.current : null;
  useEffect(() => {
    setOpenReady(false);
    setFaded(false);
    if (stage !== "open") handoff.current.clear();
  }, [stage, state?.roundId]);
  useEffect(() => {
    if (!openReady) return;
    // The walls come down for good: only when the grid fades over the tank, not on a reload into open.
    if (leavingRef.current) release();
    const timer = setTimeout(() => setFaded(true), GRID_FADE_MS);
    return () => clearTimeout(timer);
  }, [openReady]);
  const gridState = caged ? state : leaving;
  const leavingRef = useRef(leaving);
  leavingRef.current = leaving;

  return (
    <main className={styles.root} data-stage={stage} data-connected={connected}>
      <div ref={frame} className={styles.frame} style={{ width: STAGE_W, height: STAGE_H }}>
        {stage === "open" && state && (
          <Open players={players} gridSize={state.gridSize} socket={socket} handoff={handoff.current} onReady={onOpenReady} />
        )}
        {gridState && (
          <div key={gridState.roundId} className={styles.gridLayer} data-leaving={!caged && openReady}
            style={{ animationDuration: `${GRID_FADE_MS}ms` }}>
            <Grid state={gridState} clockOffset={clockOffset} handoff={handoff.current} leaving={!caged && openReady}
              looks={looks.current}
              reactions={caged ? reactions.filter(({ roundId }) => roundId === gridState.roundId) : undefined} />
          </div>
        )}
        {(lobby || diving) && (
          <div className={styles.entry} data-entry={entry} style={{
            "--entry-duration": `${WATER_ENTRY_MS}ms`,
            "--entry-reduced-duration": `${WATER_ENTRY_REDUCED_MS}ms`,
          } as React.CSSProperties}>
            <Landing diving={diving} onDiveEnd={onDiveEnd} />
            <div className={styles.ocean}>
              <WaterBackdrop entry={entry} floaters={floaters} />
            </div>
          </div>
        )}
      </div>

      <ProjectionControls frame={frame} online={online} total={players.length}
        feedExit={state?.feedExit ?? null} onFeedExit={(value) => socket.current?.emit("admin", { cmd: "feedExit", value })} />
    </main>
  );
}
