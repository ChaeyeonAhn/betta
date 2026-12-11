// Open stage: when two bettas meet, their SNS icons bubble up (Open.tsx calls
// this from its frame loop; everything is plain DOM in one layer, moved by
// transform, so nothing re-renders).
//
//   along     two alike bettas (genomeDistance < SIMILAR) meet: one bubble
//             between them holding an icon from each. While they keep swimming
//             together it follows them, grows (up to ALONG_MAX) and takes on
//             another icon from one, then the other, every ADD_S. When they
//             part it floats up and fades.
//   conflict  two unlike bettas meet: each sends up a small bubble of its own
//             with one of its icons. They never merge.
//
// The icons are each betta's own (wake.ts growIcons: what its visitor did in
// the feed). At most MAX_BUBBLES are on screen; a meeting past that shows none.

import type { ReactionKind } from "@/lib/protocol";
import { iconAspect, iconUrl } from "@/app/_components/surfaceIconImages";
import styles from "./Open.module.css";

type Seen = { x: number; y: number; scale: number };

const MAX_BUBBLES = 12;
/** A bubble's lower edge sits this far above the fish's centre, in projected px at depth 0 (scaled with the fish), so it never covers the head. */
const CLEAR = 48;
/** Diameters, projected px at depth 0: big enough to read on the projection. */
const CONFLICT_SIZE = 54;
const ALONG_START = 77;
const ALONG_MAX = 205;
/** px per second of swimming together. */
const ALONG_GROW = 11;
const ADD_S = 2.2;
const MAX_ICONS = 6;
/** An along bubble with no "together" or meeting for this long lets go. */
const PART_S = 1.4;
/** A bubble that has let go (or a conflict bubble) rises this far over this long, fading. */
const RISE_PX = 140;
const RISE_S = 2.6;
/** A bubble's top edge comes no closer to the frame's top than this (px). */
const TOP_GAP = 8;

type Bubble = {
  el: HTMLDivElement;
  icons: HTMLDivElement;
  kinds: number;
  x: number; y: number; scale: number;
  size: number;
  /** along: the pair it follows, until it lets go. */
  pair: [string, string] | null;
  lastSeen: number;
  together: number;
  /** Seconds since it let go; null while it still follows its pair. */
  rising: number | null;
};

export function createMeetBubbles(layer: HTMLElement, iconsOf: (id: string) => ReactionKind[]) {
  const bubbles: Bubble[] = [];
  const alongByPair = new Map<string, Bubble>();
  const turn = new Map<string, number>();

  const nextIcon = (id: string): ReactionKind => {
    const kinds = iconsOf(id);
    const i = turn.get(id) ?? Math.floor(Math.random() * kinds.length);
    turn.set(id, i + 1);
    return kinds[i % kinds.length];
  };

  const make = (size: number, conflict: boolean) => {
    const el = document.createElement("div");
    el.className = conflict ? `${styles.bubble} ${styles.bubbleSmall}` : styles.bubble;
    const icons = document.createElement("div");
    icons.className = styles.bubbleIcons;
    el.appendChild(icons);
    layer.appendChild(el);
    el.style.width = el.style.height = `${size}px`;
    return { el, icons };
  };

  const addIcon = (bubble: Bubble, kind: ReactionKind) => {
    const img = document.createElement("img");
    img.src = iconUrl(kind);
    img.alt = "";
    img.style.aspectRatio = String(iconAspect(kind));
    bubble.icons.appendChild(img);
    bubble.kinds++;
    bubble.icons.dataset.count = String(bubble.kinds);
  };

  const remove = (bubble: Bubble) => {
    bubble.el.remove();
    bubbles.splice(bubbles.indexOf(bubble), 1);
  };

  /** Where a bubble of diameter `size` sits over a fish: its centre half a size above CLEAR. */
  const above = (a: Seen, size: number) => ({ x: a.x, y: a.y - (CLEAR + size / 2) * a.scale, scale: a.scale });
  const between = (a: Seen, b: Seen, size: number) => {
    const pa = above(a, size), pb = above(b, size);
    return { x: (pa.x + pb.x) / 2, y: Math.min(pa.y, pb.y), scale: (a.scale + b.scale) / 2 };
  };

  return {
    /** Two bettas met (Open's `near` / `bump`); `along` when they are alike. */
    meet(now: number, idA: string, a: Seen, idB: string, b: Seen, along: boolean) {
      if (along) {
        const key = `${idA}|${idB}`;
        const known = alongByPair.get(key);
        if (known) {
          known.lastSeen = now;
          return;
        }
        if (bubbles.length >= MAX_BUBBLES) return;
        const { el, icons } = make(ALONG_START, false);
        const bubble: Bubble = {
          el, icons, kinds: 0, ...between(a, b, ALONG_START), size: ALONG_START,
          pair: [idA, idB], lastSeen: now, together: 0, rising: null,
        };
        addIcon(bubble, nextIcon(idA));
        addIcon(bubble, nextIcon(idB));
        bubbles.push(bubble);
        alongByPair.set(key, bubble);
        return;
      }
      for (const [id, at] of [[idA, a], [idB, b]] as const) {
        if (bubbles.length >= MAX_BUBBLES) return;
        const { el, icons } = make(CONFLICT_SIZE, true);
        const bubble: Bubble = {
          el, icons, kinds: 0, ...above(at, CONFLICT_SIZE), size: CONFLICT_SIZE,
          pair: null, lastSeen: now, together: 0, rising: 0,
        };
        addIcon(bubble, nextIcon(id));
        bubbles.push(bubble);
      }
    },

    /** One frame of two alike bettas swimming together (Open's `together`). */
    together(now: number, dt: number, idA: string, idB: string) {
      const bubble = alongByPair.get(`${idA}|${idB}`);
      if (!bubble || bubble.rising !== null) return;
      bubble.lastSeen = now;
      const before = bubble.together;
      bubble.together += dt;
      bubble.size = Math.min(ALONG_MAX, bubble.size + ALONG_GROW * dt);
      if (bubble.kinds < MAX_ICONS && Math.floor(bubble.together / ADD_S) > Math.floor(before / ADD_S)) {
        addIcon(bubble, nextIcon(bubble.kinds % 2 === 0 ? idA : idB));
      }
    },

    /** Move every bubble; `seen` gives where each betta is drawn now (projected px). */
    frame(now: number, dt: number, seen: (id: string) => Seen | undefined) {
      for (const bubble of [...bubbles]) {
        if (bubble.pair && bubble.rising === null) {
          const a = seen(bubble.pair[0]);
          const b = seen(bubble.pair[1]);
          if (!a || !b || (now - bubble.lastSeen) / 1000 > PART_S) {
            bubble.rising = 0;
            alongByPair.delete(bubble.pair.join("|"));
          } else {
            const to = between(a, b, bubble.size);
            const follow = 1 - Math.exp(-6 * dt);
            bubble.x += (to.x - bubble.x) * follow;
            bubble.y += (to.y - bubble.y) * follow;
            bubble.scale += (to.scale - bubble.scale) * follow;
          }
        }
        let opacity = 1;
        let rise = 0;
        if (bubble.rising !== null) {
          bubble.rising += dt;
          const t = bubble.rising / RISE_S;
          if (t >= 1) {
            remove(bubble);
            continue;
          }
          rise = RISE_PX * (1 - (1 - t) * (1 - t));
          opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
        } else {
          // Fade in over the first moment.
          opacity = Math.min(1, bubble.together * 4 + 0.6);
        }
        const size = bubble.size * bubble.scale;
        // Kept on screen: a fish near the surface has its bubble beside its head rather than cut off at the top.
        const top = Math.max(TOP_GAP, bubble.y - size / 2 - rise * bubble.scale);
        bubble.el.style.width = bubble.el.style.height = `${size}px`;
        bubble.el.style.opacity = String(opacity);
        bubble.el.style.transform = `translate(${bubble.x - size / 2}px, ${top}px)`;
      }
    },

    clear() {
      for (const bubble of [...bubbles]) remove(bubble);
      alongByPair.clear();
    },
  };
}
