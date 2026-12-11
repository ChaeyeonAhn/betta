"use client";

// The "cube" way out of the feed (protocol FeedExit): the "you're all caught
// up!" box opens out into a wireframe cube, one cell of the grid, and the
// phone moves into it while the feed gives way to the water behind.
//
// Drawn as twelve SVG lines, moved every frame. First the box's outline
// squares up and a back face draws out of it (the depth), then the cube comes
// at the viewer until its front face has passed, fading as it goes.

import { useEffect, useRef } from "react";
import styles from "./FakeFeed.module.css";

/** The whole way out (ms): about a third opening out, the rest moving in. */
export const CUBE_EXIT_MS = 2600;
const OPEN = 0.36;
/** How far the back face sits, as a share of the side: up and to the right. */
const DEPTH = 0.34;
const BACK_SCALE = 0.7;
/** At the end the cube is this many times its size (the front face is long past the screen). */
const ZOOM = 9;

type Rect = { x: number; y: number; width: number; height: number };

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function CubeExit({ from, box }: { from: number; box: Rect }) {
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const group = useRef<SVGGElement>(null);

  useEffect(() => {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const side = Math.min(window.innerWidth * 0.62, Math.max(box.width, box.height) * 0.9);
    let raf = 0;
    const frame = () => {
      const t = clamp01((performance.now() - from) / CUBE_EXIT_MS);
      const open = smooth(clamp01(t / OPEN));
      const move = clamp01((t - OPEN) / (1 - OPEN));
      // Front face: from the box's outline to a square of `side`.
      const w = box.width + (side - box.width) * open;
      const h = box.height + (side - box.height) * open;
      const front = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
      // Back face: grows out of the front as the depth opens.
      const depth = side * DEPTH * open;
      const shrink = 1 - (1 - BACK_SCALE) * open;
      const back = front.map(([x, y]) => [x * shrink + depth, y * shrink - depth]);
      const edges = [
        ...[0, 1, 2, 3].map((i) => [front[i], front[(i + 1) % 4]]),
        ...[0, 1, 2, 3].map((i) => [back[i], back[(i + 1) % 4]]),
        ...[0, 1, 2, 3].map((i) => [front[i], back[i]]),
      ];
      edges.forEach(([a, b], i) => {
        const line = lines.current[i];
        if (!line) return;
        line.setAttribute("x1", String(a[0]));
        line.setAttribute("y1", String(a[1]));
        line.setAttribute("x2", String(b[0]));
        line.setAttribute("y2", String(b[1]));
      });
      // Then into it: the cube grows about its middle (between the faces), faster and faster.
      const zoom = 1 + (ZOOM - 1) * move * move * move;
      const mx = depth / 2;
      const my = -depth / 2;
      group.current?.setAttribute("transform", `translate(${cx - mx * zoom} ${cy - my * zoom}) scale(${zoom})`);
      group.current?.setAttribute("opacity", String(1 - clamp01((move - 0.55) / 0.45)));
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [from, box]);

  return (
    <svg className={styles.cubeExit} aria-hidden>
      <g ref={group}>
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} ref={(el) => { lines.current[i] = el; }} data-back={i >= 4 && i < 8} />
        ))}
      </g>
    </svg>
  );
}
