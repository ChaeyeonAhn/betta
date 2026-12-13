"use client";

// Open stage on the phone: drag to steer, and only that (no tilt, no sound).
// A finger on the screen steers toward where it is from the ring's centre (the
// betta swims that way); let go and it stops steering. No hint icon. A dot in
// the ring shows the steering like a spirit level, and the arrow on the side
// it leans to lights up. Sends {x, y} in -1…1 about 20 times a second; the
// screen adds it as the strongest of the fish's forces. Until `from` (the open
// tank's intro, OPEN_INTRO_MS) the ring is dim and the finger steers nothing.

import { useEffect, useRef, useState } from "react";
import type { Steer } from "@/lib/protocol";
import styles from "./controls.module.css";

const RADIUS = 110;
const SEND_MS = 50;
const TAP_SLOP = 8;

export function TiltConsole({ onSteer, from = 0 }: {
  onSteer: (steer: Steer) => void;
  /** Local epoch ms the console wakes; before it, nothing is steered. */
  from?: number;
}) {
  const [awake, setAwake] = useState(() => Date.now() >= from);
  const isAwake = useRef(awake);
  isAwake.current = awake;
  useEffect(() => {
    setAwake(Date.now() >= from);
    if (Date.now() >= from) return;
    const timer = setTimeout(() => setAwake(true), from - Date.now());
    return () => clearTimeout(timer);
  }, [from]);
  const pad = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const arrows = useRef<(HTMLDivElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number; moved: boolean; steer: Steer } | null>(null);

  // What the console says now: the finger while dragging, else nothing.
  const current = (): Steer => (isAwake.current && drag.current?.moved ? drag.current.steer : { x: 0, y: 0 });

  useEffect(() => {
    const timer = setInterval(() => onSteer(current()), SEND_MS);
    return () => {
      clearInterval(timer);
      onSteer({ x: 0, y: 0 });
    };
  }, [onSteer]);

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
  }, []);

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
      <div ref={pad} className={styles.level} data-awake={awake} style={{ width: RADIUS * 2 + 40, height: RADIUS * 2 + 40 }}>
        <div className={styles.ring} />
        <div className={styles.center} />
        {(["up", "right", "down", "left"] as const).map((side, i) => (
          <div key={side} ref={(el) => { arrows.current[i] = el; }} className={styles.arrow} data-side={side} />
        ))}
        <div ref={dot} className={styles.dot} />
      </div>
    </main>
  );
}
