"use client";

// The way out of the feed: the "you're all caught
// up!" box becomes the back of the visitor's own cell, seen straight on.
//
// Drawn as twelve SVG lines, moved every frame. First the box's outline
// squares up into the cell's back face, in the middle of the screen; then the
// front face opens out from it towards the viewer, past the sides of the
// screen, its corners joined to the back's: one-point perspective, as the
// phone's camera sees the cell from outside before it swims in (GridTank's PovCamera). The
// lines end exactly where the cell's own are drawn, which waits under the
// feed (Phone), so when the water clears the wire simply is the cell.

import { useEffect, useRef } from "react";
import { OUTSIDE_FOV, outsideDistance } from "@/app/screen/scenes/GridTank";
import styles from "./FakeFeed.module.css";

/** The whole move (ms): squaring up, then the depth opening (overlapping a little). */
export const CUBE_EXIT_MS = 2100;
/**
 * One frame moves it on by at most this much (ms): the phone can stall as the
 * cell under the feed starts to show, and the move should wait for it rather
 * than jump to its end.
 */
const MAX_STEP_MS = 34;
const SQUARE_END = 0.5;
const DEPTH_START = 0.35;

type Rect = { x: number; y: number; width: number; height: number };

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** On screen, the side (px) of a cell face this many cell sides from the camera. */
function faceSide(distance: number) {
  return window.innerHeight / (2 * Math.tan((OUTSIDE_FOV / 2) * Math.PI / 180) * distance);
}

/** `onDone`: once the move has played to its end (in frames shown, not wall time). */
export function CubeExit({ box, onDone }: { box: Rect; onDone: () => void }) {
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const distance = outsideDistance(window.innerWidth / window.innerHeight);
    const back = faceSide(distance + 1);
    const front = faceSide(distance);
    const bx = box.x + box.width / 2;
    const by = box.y + box.height / 2;
    let raf = 0;
    let played = 0;
    let last: number | null = null;
    const frame = (now: number) => {
      played += last === null ? 0 : Math.min(MAX_STEP_MS, now - last);
      last = now;
      const t = clamp01(played / CUBE_EXIT_MS);
      const square = smooth(clamp01(t / SQUARE_END));
      const depth = smooth(clamp01((t - DEPTH_START) / (1 - DEPTH_START)));
      // Back face: from the box, to a square in the middle.
      const w = box.width + (back - box.width) * square;
      const h = box.height + (back - box.height) * square;
      const x = bx + (cx - bx) * square;
      const y = by + (cy - by) * square;
      const rear = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
      // Front face: grows out of the back, about the same centre.
      const grow = 1 + (front / back - 1) * depth;
      const near = rear.map(([px, py]) => [px * grow, py * grow]);
      const edges = [
        ...[0, 1, 2, 3].map((i) => [near[i], near[(i + 1) % 4]]),
        ...[0, 1, 2, 3].map((i) => [rear[i], rear[(i + 1) % 4]]),
        ...[0, 1, 2, 3].map((i) => [near[i], rear[i]]),
      ];
      edges.forEach(([a, b], i) => {
        const line = lines.current[i];
        if (!line) return;
        line.setAttribute("x1", String(x + a[0]));
        line.setAttribute("y1", String(y + a[1]));
        line.setAttribute("x2", String(x + b[0]));
        line.setAttribute("y2", String(y + b[1]));
      });
      if (t < 1) raf = requestAnimationFrame(frame);
      else done.current();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [box]);

  return (
    <svg className={styles.cubeExit} aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} ref={(el) => { lines.current[i] = el; }} data-face={i < 4 ? "front" : "back"} />
      ))}
    </svg>
  );
}
