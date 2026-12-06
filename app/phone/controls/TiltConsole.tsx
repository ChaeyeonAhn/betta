"use client";

// Open stage on the phone: lay it flat and tilt to steer. Level is always the
// phone lying flat, screen to the ceiling (useTilt `flat`), however it was held
// when the console opened; it steers like a marble on the screen (right edge
// down: right; top edge down: up). A dot in the ring shows the tilt like a
// spirit level, and the arrow on the side it leans to lights up. Held upright,
// it stops steering (the betta swims on by itself) and a large tilt icon asks
// for the phone to be laid flat. Without a sensor (desktop, plain http)
// dragging the ring steers instead. Sends {x, y} in -1…1 about 20 times a
// second; the screen adds it as the strongest of the fish's forces.

import { useEffect, useRef, useState } from "react";
import { Hint } from "@/app/_components/Hint";
import { loadSound, playSound } from "@/app/_components/sound";
import type { Steer } from "@/lib/protocol";
import { useTilt } from "../useTilt";
import { motionAsked } from "../motion";
import styles from "./controls.module.css";

const RADIUS = 110;
const SEND_MS = 50;
/** Tilt this small (of the full range) still counts as level. */
const DEAD = 0.08;
/** The tilt icon shows this long once the sensor speaks, then only while the phone is upright. */
const HINT_MS = 6000;
const TAP_SLOP = 8;
/** A bubble when the steering swings to a new direction (or starts from level), at most this often. */
const BUBBLE_GAP_MS = 1500;
const BUBBLE_TURN_COS = 0.5;

const ease = (v: number) => {
  const size = Math.max(0, (Math.abs(v) - DEAD) / (1 - DEAD));
  return Math.sign(v) * size;
};

export function TiltConsole({ onSteer }: { onSteer: (steer: Steer) => void }) {
  const { tilt, active, needsTap: waiting, upright } = useTilt({ flat: true });
  // Once the start screen has asked, a silent sensor isn't waiting for a tap: dragging the ring steers.
  const needsTap = waiting && !motionAsked();
  const pad = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const arrows = useRef<(HTMLDivElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number; moved: boolean; steer: Steer } | null>(null);
  const [hinting, setHinting] = useState(true);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setHinting(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [active]);

  // What the console says now: the finger while dragging, else the tilt.
  const current = (): Steer => {
    if (drag.current?.moved) return drag.current.steer;
    if (!active) return { x: 0, y: 0 };
    return { x: ease(tilt.current.x), y: ease(tilt.current.y) };
  };

  // Bubbles as the betta swings round: a fresh push from level, or a turn of more than 60°.
  useEffect(() => {
    let gulp: AudioBuffer | null = null;
    loadSound("/audio/bubbles/bubble-gulp-phone.mp3").then((buffer) => { gulp = buffer; }).catch(() => {});
    let heading: Steer | null = null;
    let quietUntil = 0;
    const timer = setInterval(() => {
      const steer = current();
      const size = Math.hypot(steer.x, steer.y);
      if (size < 0.25) {
        heading = null;
        return;
      }
      const now = performance.now();
      const turned = !heading || (steer.x * heading.x + steer.y * heading.y) / size < BUBBLE_TURN_COS;
      if (size > 0.5 && turned && now > quietUntil) {
        quietUntil = now + BUBBLE_GAP_MS;
        heading = { x: steer.x / size, y: steer.y / size };
        if (gulp) playSound(gulp, { rate: 0.92 + Math.random() * 0.16, gain: 0.7, pan: steer.x * 0.6 });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    const timer = setInterval(() => onSteer(current()), SEND_MS);
    return () => {
      clearInterval(timer);
      onSteer({ x: 0, y: 0 });
    };
  }, [onSteer, active]);

  // Draw the level every frame, without React.
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const { x, y } = current();
      if (dot.current) dot.current.style.transform = `translate(${x * RADIUS}px, ${y * RADIUS}px)`;
      // up, right, down, left
      [-y, x, y, -x].forEach((lean, i) => {
        const arrow = arrows.current[i];
        if (arrow) arrow.style.opacity = String(0.22 + 0.78 * Math.max(0, lean));
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const toSteer = (clientX: number, clientY: number): Steer => {
    const rect = pad.current!.getBoundingClientRect();
    let x = clientX - (rect.left + rect.width / 2);
    let y = clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(x, y);
    if (length > RADIUS) {
      x = (x / length) * RADIUS;
      y = (y / length) * RADIUS;
    }
    return { x: x / RADIUS, y: y / RADIUS };
  };

  return (
    <main
      className={`${styles.root} ${styles.console}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, moved: false, steer: toSteer(e.clientX, e.clientY) };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < TAP_SLOP) return;
        d.moved = true;
        d.steer = toSteer(e.clientX, e.clientY);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <div ref={pad} className={styles.level} data-upright={upright} style={{ width: RADIUS * 2 + 40, height: RADIUS * 2 + 40 }}>
        <div className={styles.ring} />
        <div className={styles.center} />
        {(["up", "right", "down", "left"] as const).map((side, i) => (
          <div key={side} ref={(el) => { arrows.current[i] = el; }} className={styles.arrow} data-side={side} />
        ))}
        <div ref={dot} className={styles.dot} />
      </div>
      {upright
        ? <Hint kind="tilt" size={150} className={styles.consoleUpright} />
        : (needsTap || !active || hinting) && <Hint kind={needsTap ? "tap" : active ? "tilt" : "steer"} size={56} className={styles.consoleHint} />}
    </main>
  );
}
