// The two pages of the betta card, drawn at 1080 × 1350 on black with white
// lines. The phone shows these pictures (BettaCard.tsx swipes between them) and
// Save / Share hands out the same two PNGs.
//
//   profile  the betta's Instagram-style profile, nothing else: the avatar,
//            posts / followers / following (lib/stats.ts followCounts), the
//            visitor's name and a one-line bio, and a grid of the betta's own
//            posts, made on the spot from its picture (bettaPosts.ts)
//   social   the six social axes (lib/stats.ts socialAxes) as a hexagon with
//            a score at each corner and the betta in the middle; what each
//            axis means is behind the phone's "?" (AXIS_MEANING), not on the card

import { AXES, bio, compact, followCounts, socialAxes, type Axis } from "@/lib/stats";
import type { BettaStats, Genome } from "@/lib/protocol";
import { bettaPosts } from "./bettaPosts";

/** Card geometry in card pixels, shared with the phone's card. */
export const CARD = {
  W: 1080,
  H: 1350,
  frame: 40,
  margin: 88,
  footer: 1274,
  /** The social page's hexagon: centre and radius; the live betta sits in `fish`. */
  hex: { x: 540, y: 660, r: 330 },
  fish: { x: 350, y: 527, w: 380, h: 266 },
};

export const CARD_FOOTER = "BETTA PROJECT";
/** The betta's size in its 720 × 504 render (BettaModel units, 182 tall view). */
export const CARD_FISH_SIZE = 112 * 0.8;
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
/** The card's words in the phone's own face, like Instagram; only the date and BETTA PROJECT stay mono. */
export const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Inter, Arial, sans-serif';
export const cardDate = (date: Date) => date.toISOString().slice(0, 10);

/** What each social axis means, for the phone's "?" (each reads a different part of what the visitor did). */
export const AXIS_MEANING: Record<Axis, string> = {
  warmth: "how often it answered friends, rather than letting them go",
  guard: "how firmly it kept strangers out",
  visibility: "how much it looked at news about itself, and posted",
  comparison: "how long it watched other people's best days",
  contact: "how often it met other bettas in the open tank",
  drive: "how hard it tapped on the glass to get out",
};

export type CardInput = {
  fish: ImageBitmap;
  genome: Genome;
  stats: BettaStats;
  /** What the visitor typed before the feed, shown as the profile's name. */
  name: string;
  seed: string;
  date: Date;
};

function page() {
  const { W, H, frame } = CARD;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.strokeRect(frame, frame, W - frame * 2, H - frame * 2);
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  return { canvas, ctx };
}

const font = (ctx: CanvasRenderingContext2D, size: number, weight = 400, family = SANS) => {
  ctx.font = `${weight} ${size}px ${family}`;
};

function footer(ctx: CanvasRenderingContext2D, date: Date) {
  const { W, margin } = CARD;
  font(ctx, 22, 400, MONO);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.fillText(cardDate(date), margin, CARD.footer);
  ctx.textAlign = "right";
  ctx.fillText(CARD_FOOTER, W - margin, CARD.footer);
}

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("card"))), "image/png"));

export async function composeProfile({ fish, genome, stats, name, seed, date }: CardInput): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { W, margin } = CARD;

  // The avatar: the betta in a ring.
  const avatar = { x: margin + 140, y: 250, r: 110 };
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatar.x, avatar.y, avatar.r, 0, Math.PI * 2);
  ctx.clip();
  const scale = (avatar.r * 3.4) / fish.width;
  ctx.drawImage(fish, avatar.x - (fish.width * scale) / 2, avatar.y - (fish.height * scale) / 2, fish.width * scale, fish.height * scale);
  ctx.restore();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(avatar.x, avatar.y, avatar.r + 8, 0, Math.PI * 2);
  ctx.stroke();

  // posts · followers · following
  const { followers, following } = followCounts(genome, stats, seed);
  const columns = 3;
  const rows = 2;
  const counts: [string, string][] = [[String(columns * rows + stats.posted), "POSTS"], [compact(followers), "FOLLOWERS"], [compact(following), "FOLLOWING"]];
  // Close together, centred in the space right of the avatar.
  const room = { from: avatar.x + avatar.r + 40, to: W - margin };
  const span = 186;
  const left = (room.from + room.to) / 2 - (span * counts.length) / 2;
  counts.forEach(([value, label], i) => {
    const cx = left + span * (i + 0.5);
    ctx.textAlign = "center";
    font(ctx, 48, 600);
    ctx.fillText(value, cx, 240);
    font(ctx, 26);
    ctx.fillText(label, cx, 292);
  });

  // The visitor's name and the one line.
  ctx.textAlign = "left";
  font(ctx, 28, 600);
  ctx.fillText(name.toLowerCase(), margin, 430);
  font(ctx, 24);
  ctx.fillText(bio(socialAxes(stats)), margin, 472);

  // The grid of posts: the betta's own, made on the spot (bettaPosts.ts).
  const gap = 8;
  const tile = (W - margin * 2 - gap * (columns - 1)) / columns;
  const top = 530;
  const posts = bettaPosts(fish, genome.hue, Math.round(tile));
  posts.slice(0, columns * rows).forEach((post, i) => {
    const x = margin + (i % columns) * (tile + gap);
    const y = top + Math.floor(i / columns) * (tile + gap);
    ctx.drawImage(post, x, y, tile, tile);
  });

  footer(ctx, date);
  return toBlob(canvas);
}

/** The hexagon's corner for axis `i` at `radius` (the first straight up, then clockwise). */
export function corner(i: number, radius: number): [number, number] {
  const angle = -Math.PI / 2 + (i / AXES.length) * Math.PI * 2;
  return [CARD.hex.x + Math.cos(angle) * radius, CARD.hex.y + Math.sin(angle) * radius];
}

/** `withFish`: draw the still betta in the middle (the saved PNG); the phone lays a live one there instead. */
export async function composeSocial({ fish, stats, date }: CardInput, withFish: boolean): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { hex } = CARD;
  const axes = socialAxes(stats);

  const ring = (radius: number) => {
    ctx.beginPath();
    AXES.forEach((_, i) => {
      const [x, y] = corner(i, radius);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
  };
  // The web: rings at quarters, and a spoke per axis.
  ctx.strokeStyle = "#3a3a3a";
  ctx.lineWidth = 1;
  for (const k of [0.25, 0.5, 0.75]) {
    ring(hex.r * k);
    ctx.stroke();
  }
  ctx.strokeStyle = "#777";
  ring(hex.r);
  ctx.stroke();
  ctx.strokeStyle = "#3a3a3a";
  AXES.forEach((_, i) => {
    const [x, y] = corner(i, hex.r);
    ctx.beginPath();
    ctx.moveTo(hex.x, hex.y);
    ctx.lineTo(x, y);
    ctx.stroke();
  });

  // This betta's shape.
  const points = AXES.map((axis, i) => corner(i, hex.r * (0.06 + 0.94 * axes[axis])));
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = "rgb(255 255 255 / 14%)";
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  for (const [x, y] of points) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (withFish) {
    const { x, y, w, h } = CARD.fish;
    ctx.drawImage(fish, x, y, w, h);
  }

  // Each corner: its score out of 100, big, and the axis's name under it.
  AXES.forEach((axis, i) => {
    const [x, y] = corner(i, hex.r + 62);
    const side = Math.abs(x - hex.x) < 4 ? "center" : x > hex.x ? "left" : "right";
    const dx = side === "left" ? -28 : side === "right" ? 28 : 0;
    const up = y < hex.y - 4 ? -22 : y > hex.y + 4 ? 26 : 0;
    ctx.textAlign = side;
    font(ctx, 46, 600);
    ctx.fillText(String(Math.round(axes[axis] * 100)), x + dx, y + up);
    font(ctx, 22);
    ctx.fillText(axis.toUpperCase(), x + dx, y + up + 44);
  });

  footer(ctx, date);
  return toBlob(canvas);
}
