// The two pages of the betta card, drawn at 1080 × 1350 on black with white
// lines. The phone shows these pictures (BettaCard.tsx swipes between them) and
// Save / Share hands out the same two PNGs.
//
//   profile  the betta's Instagram-style profile: handle, avatar, posts /
//            followers / following (lib/stats.ts followCounts), a one-line
//            bio, a row of posts (placeholders), then what the visitor did, counted
//   social   the six social axes (lib/stats.ts socialAxes) as a hexagon, the
//            betta in the middle, and where each axis comes from

import { AXES, bio, compact, followCounts, ordinal, socialAxes, type Axis } from "@/lib/stats";
import type { BettaStats, Genome } from "@/lib/protocol";
import { colourName } from "./traits";

/** Card geometry in card pixels, shared with the phone's card. */
export const CARD = {
  W: 1080,
  H: 1350,
  frame: 40,
  margin: 88,
  footer: 1274,
  /** The social page's hexagon: centre and radius; the live betta sits in `fish`. */
  hex: { x: 540, y: 600, r: 300 },
  fish: { x: 360, y: 474, w: 360, h: 252 },
};

export const CARD_FOOTER = "betta project";
/** The betta's size in its 720 × 504 render (BettaModel units, 182 tall view). */
export const CARD_FISH_SIZE = 112 * 0.8;
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
export const cardDate = (date: Date) => date.toISOString().slice(0, 10);

/** Where each social axis comes from, for the legend under the hexagon. */
export const AXIS_SOURCE: Record<Axis, string> = {
  warmth: "answered friends",
  guard: "kept strangers out",
  visibility: "looked at itself, posted",
  comparison: "watched others' best days",
  contact: "met other bettas",
  drive: "tapped on the glass",
};

export type CardInput = {
  fish: ImageBitmap;
  genome: Genome;
  stats: BettaStats;
  handle: string;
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

const font = (ctx: CanvasRenderingContext2D, size: number, weight = 400) => {
  ctx.font = `${weight} ${size}px ${MONO}`;
};

function header(ctx: CanvasRenderingContext2D, handle: string, right: string) {
  const { W, margin } = CARD;
  font(ctx, 30, 700);
  ctx.textAlign = "left";
  ctx.fillText(handle, margin, 128);
  font(ctx, 22);
  ctx.textAlign = "right";
  ctx.fillText(right, W - margin, 128);
}

function footer(ctx: CanvasRenderingContext2D, date: Date) {
  const { W, margin } = CARD;
  font(ctx, 22);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.fillText(cardDate(date), margin, CARD.footer);
  ctx.textAlign = "right";
  ctx.fillText(CARD_FOOTER, W - margin, CARD.footer);
}

function rule(ctx: CanvasRenderingContext2D, y: number) {
  const { W, margin } = CARD;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(W - margin, y);
  ctx.stroke();
}

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("card"))), "image/png"));

/** What the visitor did, as the profile's last block prints it. */
export function measures(stats: BettaStats): [string, string][] {
  return [
    ["likes", String(stats.likes)],
    ["x pressed", String(stats.dismissed)],
    ["posts scrolled", String(stats.scrolled)],
    ["replies", String(stats.replied)],
    ["taps on glass", String(stats.taps)],
    ["bettas met", String(stats.met)],
    ["broke out", stats.breakRank === null ? "the walls came down first" : `${ordinal(stats.breakRank)} of ${stats.cells}`],
  ];
}

export async function composeProfile({ fish, genome, stats, handle, seed, date }: CardInput): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { W, margin } = CARD;
  header(ctx, handle, "profile");

  // The avatar: the betta in a ring.
  const avatar = { x: margin + 100, y: 300, r: 100 };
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
  const tiles = 3;
  const counts: [string, string][] = [[String(tiles + stats.posted), "posts"], [compact(followers), "followers"], [compact(following), "following"]];
  const left = avatar.x + avatar.r + 60;
  const span = (W - margin - left) / counts.length;
  counts.forEach(([value, label], i) => {
    const cx = left + span * (i + 0.5);
    ctx.textAlign = "center";
    font(ctx, 40, 700);
    ctx.fillText(value, cx, 300);
    font(ctx, 22);
    ctx.fillText(label, cx, 340);
  });

  // Name and the one line.
  ctx.textAlign = "left";
  font(ctx, 26, 700);
  ctx.fillText(`${colourName(genome.hue)} betta`, margin, 458);
  font(ctx, 24);
  ctx.fillText(bio(socialAxes(stats)), margin, 498);

  // A row of posts: placeholders for now.
  const gap = 8;
  const tile = (W - margin * 2 - gap * (tiles - 1)) / tiles;
  for (let i = 0; i < tiles; i++) {
    const x = margin + i * (tile + gap);
    ctx.fillStyle = "#111";
    ctx.fillRect(x, 540, tile, tile);
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, 540.5, tile - 1, tile - 1);
  }
  ctx.fillStyle = "#fff";

  // What the visitor did.
  const top = 540 + tile + 44;
  rule(ctx, top);
  font(ctx, 24);
  measures(stats).forEach(([label, value], i) => {
    const y = top + 58 + i * 48;
    ctx.textAlign = "left";
    ctx.fillText(label, margin, y);
    ctx.textAlign = "right";
    ctx.fillText(value, W - margin, y);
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
export async function composeSocial({ fish, stats, handle, date }: CardInput, withFish: boolean): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { margin, hex } = CARD;
  header(ctx, handle, "social");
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

  // Each axis named at its corner, with its score out of 100.
  AXES.forEach((axis, i) => {
    const [x, y] = corner(i, hex.r + 46);
    const side = Math.abs(x - hex.x) < 4 ? "center" : x > hex.x ? "left" : "right";
    ctx.textAlign = side;
    font(ctx, 24, 700);
    ctx.fillText(axis, x, y - (y < hex.y ? 14 : -10));
    font(ctx, 22);
    ctx.fillText(String(Math.round(axes[axis] * 100)), x, y + (y < hex.y ? 16 : 38));
  });

  // Where each one comes from.
  const top = hex.y + hex.r + 100;
  rule(ctx, top);
  font(ctx, 22);
  AXES.forEach((axis, i) => {
    const y = top + 44 + i * 34;
    ctx.textAlign = "left";
    ctx.fillText(axis, margin, y);
    ctx.textAlign = "right";
    ctx.fillText(AXIS_SOURCE[axis], CARD.W - margin, y);
  });

  footer(ctx, date);
  return toBlob(canvas);
}
