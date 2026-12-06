// The pages of the betta card, drawn at 1080 × 1350 on black with white
// lines. The phone shows these pictures (BettaCard.tsx swipes between two, the
// social one with a toggle between its two readings) and Save / Share hands out
// all three PNGs.
//
//   profile  the betta's profile as a photo app shows one (dark mode, like the
//            phone's Bettagram feed): handle, face in a story ring, posts /
//            followers / following (lib/stats.ts followCounts), the visitor's
//            name, a one-line bio, the profile buttons, highlights, grid tabs,
//            and the betta's own posts, made on the spot (bettaPosts.ts)
//   social   the six social axes as a hexagon with the betta in the middle,
//            read one of two ways: "score", what it means (lib/stats.ts
//            socialAxes, out of 100 at each corner), or "count", what it did
//            (AXIS_COUNT: the number behind each axis at its corner); what each
//            one means is behind the phone's "?" (AXIS_MEANING, COUNT_MEANING)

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

/**
 * The social hexagon, counted: for each axis, the number of things the visitor
 * did that it is read from, and a scale for the shape (it reaches half way at
 * `half`). One to one with the scores, so the two hexagons line up corner by corner.
 */
export const AXIS_COUNT: Record<Axis, { label: string; count: (stats: BettaStats) => number; half: number }> = {
  warmth: { label: "ANSWERED", count: (s) => s.friendAnswered, half: 3 },
  guard: { label: "KEPT OUT", count: (s) => s.strangerKeptOut, half: 2 },
  visibility: { label: "ME & POSTS", count: (s) => s.selfLooked + s.posted + s.shared, half: 3 },
  comparison: { label: "ON HIGHLIGHTS", count: (s) => s.bragAttention, half: 8 },
  contact: { label: "MET", count: (s) => s.met, half: 5 },
  drive: { label: "TAPS", count: (s) => s.taps, half: 20 },
};

/** What each count counts, for the phone's "?" on the counted hexagon. */
export const COUNT_MEANING: Record<Axis, string> = {
  warmth: "friends' messages, calls and posts it opened, answered or liked",
  guard: "follow requests from strangers it declined or let pass",
  visibility: "news about itself it opened, and things it posted or shared",
  comparison: "seconds on other people's best days, plus likes and opens there",
  contact: "times it met another betta in the open tank",
  drive: "taps on the glass, its own or one it helped break",
};

export type SocialView = "score" | "count";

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

/** The app's colours on the profile page (a photo app's dark mode, as the phone's feed). */
const APP = { ink: "#f5f5f5", dim: "#a8a8a8", button: "#363636", link: "#e0f1ff", sep: "#262626" };

/** A 24-unit line icon (SVG path data, as the feed's icons) at (x, y), `size` px. */
function icon(ctx: CanvasRenderingContext2D, d: string, x: number, y: number, size: number, filled = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  const path = new Path2D(d);
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = APP.ink;
  ctx.fillStyle = APP.ink;
  if (filled) ctx.fill(path);
  else ctx.stroke(path);
  ctx.restore();
}

const ICON = {
  chevron: "M7 10 L 12 15 L 17 10",
  plus: "M7.5 3 H 16.5 A 4.5 4.5 0 0 1 21 7.5 V 16.5 A 4.5 4.5 0 0 1 16.5 21 H 7.5 A 4.5 4.5 0 0 1 3 16.5 V 7.5 A 4.5 4.5 0 0 1 7.5 3 Z M12 7.5 V 16.5 M 7.5 12 H 16.5",
  menu: "M3.5 6.5 H 20.5 M 3.5 12 H 20.5 M 3.5 17.5 H 20.5",
  grid: "M3 3 H 21 V 21 H 3 Z M 9 3 V 21 M 15 3 V 21 M 3 9 H 21 M 3 15 H 21",
  reels: "M7.5 3 H 16.5 A 4.5 4.5 0 0 1 21 7.5 V 16.5 A 4.5 4.5 0 0 1 16.5 21 H 7.5 A 4.5 4.5 0 0 1 3 16.5 V 7.5 A 4.5 4.5 0 0 1 7.5 3 Z M3 8.5 H 21 M 8.2 3.2 L 11 8.5 M 13.8 3.2 L 16.6 8.5 M10.3 11.6 V 17.2 L 15 14.4 Z",
  tagged: "M4 3 H 20 V 18 H 15 L 12 21 L 9 18 H 4 Z M12 7 A 2.6 2.6 0 1 0 12 12.2 A 2.6 2.6 0 1 0 12 7 Z M7.5 16 C 8.4 14 10 13.4 12 13.4 C 14 13.4 15.6 14 16.5 16",
  personPlus: "M9.5 4 A 3.6 3.6 0 1 0 9.5 11.2 A 3.6 3.6 0 1 0 9.5 4 Z M3 20 C 3.6 16 6 14 9.5 14 C 13 14 15.4 16 16 20 M18.5 7 V 13 M 15.5 10 H 21.5",
};

/** A circle filled with `image` (cropped to its middle), for the avatar and the highlights. */
function roundPicture(ctx: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, x: number, y: number, r: number, zoom = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#121212";
  ctx.fill();
  ctx.clip();
  const scale = (r * 2 * zoom) / Math.min(image.width, image.height);
  ctx.drawImage(image, x - (image.width * scale) / 2, y - (image.height * scale) / 2, image.width * scale, image.height * scale);
  ctx.restore();
}

/** The unseen-story ring, warm to violet round the circle (a flat gradient where conic ones aren't drawn). */
function storyRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const stops: [number, string][] = [[0, "#feda75"], [0.25, "#fa7e1e"], [0.5, "#d62976"], [0.75, "#962fbf"], [1, "#feda75"]];
  const gradient = typeof ctx.createConicGradient === "function"
    ? ctx.createConicGradient(Math.PI * 0.8, x, y)
    : ctx.createLinearGradient(x - r, y + r, x + r, y - r);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * The betta's profile, as a photo app shows one (dark mode, like the phone's
 * feed): its handle at the top, its face in a story ring, posts / followers /
 * following, the visitor's name, the betta's bio, the profile buttons, a row of
 * highlights, the grid tabs, and its posts (bettaPosts.ts) running off the bottom.
 */
export async function composeProfile({ fish, genome, stats, name, seed, date }: CardInput): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { W, frame } = CARD;
  const left = frame + 34;
  const right = W - frame - 34;
  // The app's screen: inside the frame, down to a line above the card's footer.
  const screenBottom = CARD.footer - 50;
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame + 1, frame + 1, W - frame * 2 - 2, screenBottom - frame - 1);
  ctx.clip();

  // The top bar: the handle with its chevron; new post and the menu.
  const handle = (name.toLowerCase().replace(/[^a-z0-9._]+/g, ".").replace(/^\.|\.$/g, "") || "betta");
  ctx.fillStyle = APP.ink;
  ctx.textAlign = "left";
  font(ctx, 40, 700);
  ctx.fillText(handle, left, 118);
  icon(ctx, ICON.chevron, left + ctx.measureText(handle).width + 6, 88, 34);
  icon(ctx, ICON.plus, right - 120, 78, 46);
  icon(ctx, ICON.menu, right - 46, 78, 46);

  // The face in its ring, and the three counts beside it.
  const avatar = { x: left + 92, y: 252, r: 84 };
  storyRing(ctx, avatar.x, avatar.y, avatar.r + 11);
  roundPicture(ctx, fish, avatar.x, avatar.y, avatar.r, 1.7);
  const { followers, following } = followCounts(genome, stats, seed);
  const posts = bettaPosts(fish, genome.hue, 360);
  const counts: [string, string][] = [[String(posts.length + stats.posted), "posts"], [compact(followers), "followers"], [compact(following), "following"]];
  const room = { from: avatar.x + avatar.r + 40, to: right };
  const span = (room.to - room.from) / counts.length;
  counts.forEach(([value, label], i) => {
    const cx = room.from + span * (i + 0.5);
    ctx.textAlign = "center";
    ctx.fillStyle = APP.ink;
    font(ctx, 42, 700);
    ctx.fillText(value, cx, 248);
    font(ctx, 28);
    ctx.fillText(label, cx, 290);
  });

  // The visitor's name, what it is, its bio, a link.
  ctx.textAlign = "left";
  ctx.fillStyle = APP.ink;
  font(ctx, 30, 700);
  ctx.fillText(name, left, 392);
  ctx.fillStyle = APP.dim;
  font(ctx, 28);
  ctx.fillText("Betta fish", left, 432);
  ctx.fillStyle = APP.ink;
  ctx.fillText(bio(socialAxes(stats)), left, 470);
  ctx.fillStyle = APP.link;
  font(ctx, 28, 600);
  ctx.fillText("betta-sigma.vercel.app", left, 508);

  // Edit profile · Share profile · suggest people.
  const buttonsTop = 536;
  const buttonH = 66;
  const small = 72;
  const wide = (right - left - small - 16) / 2;
  const button = (x: number, w: number, label?: string, path?: string) => {
    ctx.fillStyle = APP.button;
    ctx.beginPath();
    ctx.roundRect(x, buttonsTop, w, buttonH, 14);
    ctx.fill();
    if (label) {
      ctx.fillStyle = APP.ink;
      ctx.textAlign = "center";
      font(ctx, 28, 600);
      ctx.fillText(label, x + w / 2, buttonsTop + 43);
    }
    if (path) icon(ctx, path, x + (w - 36) / 2, buttonsTop + 15, 36);
  };
  button(left, wide, "Edit profile");
  button(left + wide + 8, wide, "Share profile");
  button(right - small, small, undefined, ICON.personPlus);

  // Highlights: a few of its own pictures in rings, and New.
  const highlightY = 690;
  const highlightR = 56;
  const highlights = ["tank", "grid", "feed", "friends"];
  const step = 168;
  highlights.forEach((label, i) => {
    const x = left + highlightR + 10 + i * step;
    ctx.strokeStyle = "#555";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, highlightY, highlightR + 8, 0, Math.PI * 2);
    ctx.stroke();
    roundPicture(ctx, posts[(i + 1) % posts.length], x, highlightY, highlightR);
    ctx.fillStyle = APP.ink;
    ctx.textAlign = "center";
    font(ctx, 24);
    ctx.fillText(label, x, highlightY + highlightR + 46);
  });
  {
    const x = left + highlightR + 10 + highlights.length * step;
    ctx.strokeStyle = "#555";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, highlightY, highlightR + 8, 0, Math.PI * 2);
    ctx.stroke();
    icon(ctx, "M12 5 V 19 M 5 12 H 19", x - 24, highlightY - 24, 48);
    ctx.fillStyle = APP.ink;
    ctx.textAlign = "center";
    font(ctx, 24);
    ctx.fillText("New", x, highlightY + highlightR + 46);
  }

  // The grid's tabs: posts (on, underlined), reels, tagged.
  const tabsY = 832;
  const third = (W - frame * 2) / 3;
  [ICON.grid, ICON.reels, ICON.tagged].forEach((path, i) => {
    const cx = frame + third * (i + 0.5);
    ctx.globalAlpha = i === 0 ? 1 : 0.55;
    icon(ctx, path, cx - 22, tabsY, 44);
    ctx.globalAlpha = 1;
  });
  ctx.fillStyle = APP.ink;
  ctx.fillRect(frame, tabsY + 62, third, 3);
  ctx.fillStyle = APP.sep;
  ctx.fillRect(frame + third, tabsY + 63, third * 2, 1);

  // The posts, three across edge to edge, running on below the screen's edge.
  const gap = 3;
  const tile = (W - frame * 2 - gap * 2) / 3;
  const gridTop = tabsY + 68;
  posts.forEach((post, i) => {
    const x = frame + (i % 3) * (tile + gap);
    const y = gridTop + Math.floor(i / 3) * (tile + gap);
    ctx.drawImage(post, x, y, tile, tile);
  });
  ctx.restore();

  // The screen's edge, then the card's own footer.
  ctx.fillStyle = "#fff";
  ctx.fillRect(frame, screenBottom, W - frame * 2, 2);
  footer(ctx, date);
  return toBlob(canvas);
}

/** The hexagon's corner for axis `i` at `radius` (the first straight up, then clockwise). */
export function corner(i: number, radius: number): [number, number] {
  const angle = -Math.PI / 2 + (i / AXES.length) * Math.PI * 2;
  return [CARD.hex.x + Math.cos(angle) * radius, CARD.hex.y + Math.sin(angle) * radius];
}

/** `withFish`: draw the still betta in the middle (the saved PNG); the phone lays a live one there instead. */
export async function composeSocial({ fish, stats, date }: CardInput, withFish: boolean, view: SocialView = "score"): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = page();
  const { hex } = CARD;
  const scores = socialAxes(stats);
  const counts = Object.fromEntries(AXES.map((axis) => [axis, AXIS_COUNT[axis].count(stats)])) as Record<Axis, number>;
  // The shape: the scores, or each count against its scale.
  const axes = view === "score" ? scores
    : Object.fromEntries(AXES.map((axis) => [axis, counts[axis] / (counts[axis] + AXIS_COUNT[axis].half)])) as Record<Axis, number>;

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

  // Which reading this is, small, top left (the phone's toggle sits over it).
  font(ctx, 22, 400, MONO);
  ctx.textAlign = "left";
  ctx.fillText(view === "score" ? "SCORES" : "COUNTS", CARD.margin, CARD.frame + 62);

  // Each corner: its score out of 100 (or its count), big, and the axis's (or the count's) name under it.
  AXES.forEach((axis, i) => {
    const [x, y] = corner(i, hex.r + 62);
    const side = Math.abs(x - hex.x) < 4 ? "center" : x > hex.x ? "left" : "right";
    const dx = side === "left" ? -28 : side === "right" ? 28 : 0;
    const up = y < hex.y - 4 ? -22 : y > hex.y + 4 ? 26 : 0;
    ctx.textAlign = side;
    font(ctx, 46, 600);
    ctx.fillText(String(view === "score" ? Math.round(scores[axis] * 100) : counts[axis]), x + dx, y + up);
    font(ctx, 22);
    ctx.fillText(view === "score" ? axis.toUpperCase() : AXIS_COUNT[axis].label, x + dx, y + up + 44);
  });

  footer(ctx, date);
  return toBlob(canvas);
}
