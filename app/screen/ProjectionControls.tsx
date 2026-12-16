"use client";

// The projection's setup panel: P opens it in the middle of the window and P
// closes it. Size, position, brightness, contrast and volume, plus the player count, and
// a sound test (the tank's hum and the strings, while the panel is open).
//
// It keeps its own state and writes the frame's CSS variables straight onto
// the frame element, so dragging a slider re-renders only this panel, never
// the scenes. It sits fixed in the middle of the window (not under the
// display's edge, where resizing the display moved the slider under the
// pointer while it was dragged, and the value jumped back and forth).

import { useEffect, useState, type RefObject } from "react";
import { setMasterVolume } from "@/app/_components/sound";
import { STAGE_H, STAGE_W } from "./scenes/gridLayout";
import styles from "./screen.module.css";

const STORAGE_KEY = "betta-projection-scale";
const MIN_SCALE = 10;
const MAX_SCALE = 300;
/** Shift of the display's centre from the window's centre, in window px. */
const MAX_OFFSET = 2000;
const MIN_BRIGHTNESS = 50;
const MAX_BRIGHTNESS = 200;
/** Contrast around mid grey: above 100% the darks go deeper and the colours stand out against them. */
const MIN_CONTRAST = 50;
const MAX_CONTRAST = 250;
const MAX_VOLUME = 300;
/** The room's gain at 100%: everything twice as loud as it was mixed, for the venue's speakers (sound.ts limits the peaks). */
const VOLUME_GAIN = 2;

type Setup = { scaleX: number; scaleY: number; offsetX: number; offsetY: number; brightness: number; contrast: number; volume: number };

const INITIAL: Setup = { scaleX: 100, scaleY: 100, offsetX: 0, offsetY: 0, brightness: 100, contrast: 100, volume: 100 };

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

function tidy(raw: Partial<Record<keyof Setup | "x" | "y", unknown>>): Setup {
  return {
    // Saved before the panel had brightness and volume: scale was stored as x / y.
    scaleX: clamp(raw.scaleX ?? raw.x, MIN_SCALE, MAX_SCALE, INITIAL.scaleX),
    scaleY: clamp(raw.scaleY ?? raw.y, MIN_SCALE, MAX_SCALE, INITIAL.scaleY),
    offsetX: clamp(raw.offsetX, -MAX_OFFSET, MAX_OFFSET, INITIAL.offsetX),
    offsetY: clamp(raw.offsetY, -MAX_OFFSET, MAX_OFFSET, INITIAL.offsetY),
    brightness: clamp(raw.brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS, INITIAL.brightness),
    contrast: clamp(raw.contrast, MIN_CONTRAST, MAX_CONTRAST, INITIAL.contrast),
    volume: clamp(raw.volume, 0, MAX_VOLUME, INITIAL.volume),
  };
}

function apply(frame: HTMLElement, setup: Setup) {
  frame.style.setProperty("--scale-x", String(setup.scaleX / 100));
  frame.style.setProperty("--scale-y", String(setup.scaleY / 100));
  frame.style.setProperty("--offset-x", `${setup.offsetX}px`);
  frame.style.setProperty("--offset-y", `${setup.offsetY}px`);
  // Contrast first, then brightness (which multiplies, so black stays black). No filter at all
  // at 100% and 100%: it costs a compositing pass over the WebGL.
  const filters = [
    setup.contrast !== 100 && `contrast(${setup.contrast / 100})`,
    setup.brightness !== 100 && `brightness(${setup.brightness / 100})`,
  ].filter(Boolean);
  frame.style.setProperty("--frame-filter", filters.length ? filters.join(" ") : "none");
}

export function ProjectionControls({ frame, online, total, soundTest, onSoundTest }: {
  frame: RefObject<HTMLDivElement | null>;
  online: number;
  total: number;
  soundTest: boolean;
  onSoundTest: (on: boolean) => void;
}) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: Setup = INITIAL;
    try { saved = tidy(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {}); } catch {}
    setSetup(saved);
  }, []);

  useEffect(() => {
    if (!setup) return;
    if (frame.current) apply(frame.current, setup);
    setMasterVolume(VOLUME_GAIN * setup.volume / 100);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(setup)); } catch {}
  }, [setup, frame]);

  // By physical key, so a Korean input mode doesn't turn P into ㅔ.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyP" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      setOpen((value) => !value);
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The sound test lasts only while the panel is open, so it can't be left on for the show.
  useEffect(() => {
    if (!open) onSoundTest(false);
  }, [open, onSoundTest]);

  if (!open || !setup) return null;
  const change = (patch: Partial<Setup>) => setSetup((current) => tidy({ ...(current ?? INITIAL), ...patch }));
  const signed = (value: number) => `${value > 0 ? "+" : ""}${value} px`;
  const slider = (label: string, key: keyof Setup, min: number, max: number, shown: string) => (
    <label>
      {label} <output>{shown}</output>
      <input type="range" min={min} max={max} value={setup[key]} onChange={(event) => change({ [key]: Number(event.target.value) })} />
    </label>
  );

  return (
    <div className={styles.panel} role="dialog" aria-label="Projection setup">
      <div className={styles.panelHead}>
        <span>Projection</span>
        <span>{online}/{total} phones</span>
      </div>
      {slider("Width", "scaleX", MIN_SCALE, MAX_SCALE, `${Math.round(STAGE_W * setup.scaleX / 100)} px`)}
      {slider("Height", "scaleY", MIN_SCALE, MAX_SCALE, `${Math.round(STAGE_H * setup.scaleY / 100)} px`)}
      {slider("X", "offsetX", -MAX_OFFSET, MAX_OFFSET, signed(setup.offsetX))}
      {slider("Y", "offsetY", -MAX_OFFSET, MAX_OFFSET, signed(setup.offsetY))}
      {slider("Brightness", "brightness", MIN_BRIGHTNESS, MAX_BRIGHTNESS, `${setup.brightness}%`)}
      {slider("Contrast", "contrast", MIN_CONTRAST, MAX_CONTRAST, `${setup.contrast}%`)}
      {slider("Volume", "volume", 0, MAX_VOLUME, `${setup.volume}% · ×${(VOLUME_GAIN * setup.volume / 100).toFixed(1)}`)}
      <div className={styles.panelActions}>
        <button type="button" onClick={() => change({ scaleX: INITIAL.scaleX, scaleY: INITIAL.scaleY, offsetX: 0, offsetY: 0 })}>Initial setup</button>
        <button type="button" onClick={() => {
          const fit = Math.floor(100 * Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
          change({ scaleX: fit, scaleY: fit, offsetX: 0, offsetY: 0 });
        }}>Fit to window</button>
      </div>
      <div className={styles.panelActions}>
        <button type="button" aria-pressed={soundTest} onClick={() => onSoundTest(!soundTest)}>{soundTest ? "Stop sound test" : "Sound test"}</button>
      </div>
      <p className={styles.panelNote}>P closes · X drops disconnected phones · F pauses for filming · 1–5 start a scene over · B adds 8 bots, Shift+B drops them · Space→R records the sound to an mp3</p>
    </div>
  );
}
