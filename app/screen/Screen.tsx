"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBetta } from "@/hooks/useBetta";
import { bloomRoom, creak } from "@/app/_components/chimes";
import { preloadEnsemble, setGrand, setLevels, startEnsemble, stopEnsemble, VOICES, type Voice } from "@/app/_components/ensemble";
import { GROW_MS, SCENES, type AdminCommand, type Hello, type Look, type Reaction, type SessionState } from "@/lib/protocol";
import { ProjectionControls } from "./ProjectionControls";
import { Landing } from "./Landing";
import { WaterBackdrop } from "@/app/_components/PaintedWater";
import { WATER_ENTRY_MS, WATER_ENTRY_REDUCED_MS, type WaterEntry } from "@/app/_components/waterEntry";
import { Grid } from "./scenes/Grid";
import { preloadGridReactions, REACTION_MS, type GridReactionEvent } from "./scenes/GridReaction";
import { Open } from "./scenes/Open";
import { STAGE_H, STAGE_W, type GridHandoff } from "./scenes/gridLayout";
import { useRoomPause } from "@/app/_components/pauseClock";
import { useAmbience } from "./useAmbience";
import { useWakeAudio } from "./useWakeAudio";
import { startSessionRecording, stopSessionRecording } from "./sessionRecorder";
import styles from "./screen.module.css";

const GRID_FADE_MS = 2200;
/** The music's fades (s): an instrument coming in, and going out. */
const MUSIC_FADE_IN_S = 4;
const MUSIC_FADE_OUT_S = 6;
/**
 * The room's music by scene (ensemble.ts): which instruments play, and how long
 * after the scene starts each comes in (ms), so it grows as the work goes on.
 */
const MUSIC: Record<"zoom" | "break" | "open" | "test", Partial<Record<Voice, number>>> = {
  zoom: { piano: 0 },
  break: { piano: 0, strings: 0 },
  open: { bass: 0, strings: 1000, harp: 4000, piano: 4000 },
  // The setup panel's sound test, over the tank's hum.
  test: { strings: 0 },
};
/**
 * The open tank opens up at once (MUSIC.open, OPEN_FADE_S): the bass straight
 * away under everything, the strings big a second later, then the harp light
 * and the piano sparse (ensemble.ts), so it is grand and calm rather than bright.
 */
const OPEN_LEVELS: Record<Voice, number> = { piano: 1, strings: 1.6, harp: 1.2, bass: 1.7 };
const OPEN_FADE_S: Record<Voice, number> = { bass: 0.3, strings: 1, harp: 3, piano: 3 };
/** A betta becoming its adult within this long (ms) of the last one blooms softer in the room. */
const BLOOM_CLOSE_MS = 3000;
const BLOOM_CLOSE_GAIN = 0.6;
const MAX_REACTIONS = 240;
/** A phone turning this many degrees between two samples makes its cell creak; one creak at a time in the room. */
const CREAK_DEG = 12;
const CREAK_GAP_MS = 320;
/** Bots that come in per B (server/bots.ts). */
const BOTS_PER_KEY = 8;

type Props = {
  room: string;
  adminKey?: string;
  socketUrl: string | null;
};

// Admin keys (not shown anywhere): Space or → = next stage, Shift+Space = skip to born,
// R = reset, X = drop disconnected phones, P = open or close the setup panel (ProjectionControls),
// F = pause or resume the whole work for filming (every other key and every phone ignored meanwhile),
// 1–5 = start a scene over, here and on every phone (SCENES: the feed, growing up, the pull back,
// breaking out, the open tank); while paused it waits on its first frame.
// B = 8 bots come in (stand-in visitors that feed, look around and tap like phones, so one Space
// from the lobby runs the whole work through), Shift+B = every bot leaves.
// From Space out of the lobby until R brings it back, the room's sound is recorded and then
// downloaded as betta-session-<start>.mp3 (sessionRecorder.ts).
export function Screen({ room, adminKey, socketUrl }: Props) {
  const hello = useMemo<Hello>(() => ({ role: "screen", room, adminKey }), [room, adminKey]);
  const { state, clockOffset, connected, socket } = useBetta(hello, socketUrl);
  // Paused for filming: the server stops the room's clock, this page and every phone their own
  // (pauseClock.ts) and their sound, and all go on from the same frame.
  const paused = useRoomPause(state);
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
  // glass breaks (escape, go); and the open tank opens up at once, its own progression from its
  // first bar (setGrand): the bass under everything straight away, the strings big a second
  // later, then the harp light and the piano. A reset stops it.
  // The setup panel's sound test (ProjectionControls): the hum and the strings, while no scene has music of its own.
  const [soundTest, setSoundTest] = useState(false);
  const musicRunning = soundTest || (!!state && state.stage !== "lobby" && state.stage !== "input");
  const beat = state?.stage === "grid" ? state.wake?.beat : undefined;
  const scene = state?.stage === "born" && state.fillAt !== null ? "zoom"
    : state?.stage === "grid" && (beat === "escape" || beat === "go") ? "break"
    : state?.stage === "open" ? "open"
    : soundTest ? "test"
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
    const timers = (Object.entries(playing) as [Voice, number][]).map(([voice, after]) =>
      setTimeout(() => setLevels({ [voice]: open ? OPEN_LEVELS[voice] : 1 }, open ? OPEN_FADE_S[voice] : MUSIC_FADE_IN_S), after));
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

  // The feed started over (admin `scene`, key 1): the projection dives in again, as from the lobby.
  // The session's sound, recorded from the moment the room leaves the lobby (Space) until it is
  // back there (R), then downloaded as an MP3 named after its start (sessionRecorder.ts).
  // A page opened mid-session records nothing until the next one.
  const roomStage = state?.stage;
  const lastStage = useRef(roomStage);
  useEffect(() => {
    const was = lastStage.current;
    lastStage.current = roomStage;
    if (!was || !roomStage || was === roomStage) return;
    if (was === "lobby") startSessionRecording();
    else if (roomStage === "lobby") void stopSessionRecording();
  }, [roomStage]);

  const take = state?.take;
  const lastTake = useRef(take);
  useEffect(() => {
    if (take === undefined || take === lastTake.current) return;
    // The first snapshot (a reload) only notes the take: no dive for a scene already under way.
    const seen = lastTake.current !== undefined;
    lastTake.current = take;
    if (seen && state?.takeScene === "input" && state.stage === "input") setDiveArmed(true);
  }, [take, state]);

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
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
      if (event.code === "KeyF" && plain) send({ cmd: "pause", on: !paused });
      // A scene started over while paused waits on its first frame.
      else if (/^Digit[1-5]$/.test(event.code) && plain) send({ cmd: "scene", scene: SCENES[Number(event.code.slice(5)) - 1] });
      else if (paused) return;
      else if (event.code === "Space" && event.shiftKey && state?.stage === "input") send({ cmd: "goto", stage: "born" });
      else if (advance) send({ cmd: "next" });
      else if (event.code === "KeyR") send({ cmd: "reset" });
      else if (event.code === "KeyX") send({ cmd: "prune" });
      else if (event.code === "KeyB" && plain) send(event.shiftKey ? { cmd: "dropBots" } : { cmd: "addBots", count: BOTS_PER_KEY });
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [socket, state?.stage, paused]);

  const players = state?.players ?? [];
  const online = players.filter((p) => p.connected).length;

  // Each betta becoming its adult (revealAt + GROW_MS, as its phone blooms): a soft bloom in the
  // room too, once per betta; one close behind another softer.
  const reveals = JSON.stringify(players.flatMap(({ id, revealAt }) => (revealAt === null ? [] : [[id, revealAt]])));
  const bloomed = useRef(new Set<string>());
  const lastBloom = useRef(-Infinity);
  useEffect(() => {
    const timers = (JSON.parse(reveals) as [string, number][]).flatMap(([id, revealAt]) => {
      const key = `${id}@${revealAt}`;
      if (bloomed.current.has(key)) return [];
      const wait = revealAt - clockOffset + GROW_MS - Date.now();
      // Long past (the page opened mid-show): no sound.
      if (wait < -1000) {
        bloomed.current.add(key);
        return [];
      }
      return [setTimeout(() => {
        bloomed.current.add(key);
        const now = performance.now();
        bloomRoom(now - lastBloom.current < BLOOM_CLOSE_MS ? BLOOM_CLOSE_GAIN : 1);
        lastBloom.current = now;
      }, Math.max(0, wait))];
    });
    return () => timers.forEach(clearTimeout);
  }, [reveals, clockOffset]);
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
    // The walls come down for good: no sound of its own; the music opens up (MUSIC.open).
    const timer = setTimeout(() => setFaded(true), GRID_FADE_MS);
    return () => clearTimeout(timer);
  }, [openReady]);
  const gridState = caged ? state : leaving;

  return (
    <main className={styles.root} data-stage={stage} data-connected={connected}>
      <div ref={frame} className={styles.frame} style={{ width: STAGE_W, height: STAGE_H }}>
        {stage === "open" && state && (
          <Open key={state.take} players={players} gridSize={state.gridSize} socket={socket} handoff={handoff.current} onReady={onOpenReady} />
        )}
        {gridState && (
          <div key={`${gridState.roundId}:${gridState.take}`} className={styles.gridLayer} data-leaving={!caged && openReady}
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

      <ProjectionControls frame={frame} online={online} total={players.length} soundTest={soundTest} onSoundTest={setSoundTest} />
    </main>
  );
}
