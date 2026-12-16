// Bots: stand-in visitors for filming and rehearsal (the screen's B key). The
// server runs them as players without a phone; they go through the same doors
// as a phone (feed, look, taps), so the projection can't tell them apart.
// This file is only what a bot is and what it does; server/index.ts drives them.

import { randomUUID } from "node:crypto";
import { FEED_MS, type FeedEvent, type FeedTag } from "../lib/protocol.ts";

export type Brain = {
  /** 0–1 leanings the feed's gestures are drawn from (lib/stats.ts feedAxes reads them back). */
  warmth: number;
  guard: number;
  visibility: number;
  comparison: number;
  /** Seconds between two things done in the feed, on average. */
  pace: number;
  /** Session ms its feed starts (set as the feed is called), and its next gesture. */
  startAt: number | null;
  nextAt: number;
  /** Looking around in its cell: two swings of yaw and one of pitch (deg, rad/s, rad). */
  look: { a1: number; w1: number; p1: number; a2: number; w2: number; p2: number; a3: number; w3: number; p3: number };
  /** ms into the `look` beat before it starts looking around, and into `go` before it taps. */
  lookAfter: number;
  tapAfter: number;
  /** Taps a second once it taps. */
  tapRate: number;
  /**
   * Its joystick in the open tank: slow swings across (x) and up and down (y), two each at
   * rates that never line up (rad/s), and how hard it pushes, rising and easing (w).
   */
  steer: { x1: number; x2: number; px1: number; px2: number; y1: number; y2: number; py1: number; py2: number; w: number; pw: number };
};

const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
/** Leaning one way or the other more often than sitting in the middle, so the room's colours spread. */
const leaning = () => {
  const v = Math.random();
  return Math.random() < 0.6 ? (v < 0.5 ? v * 0.5 : 0.75 + (v - 0.5) * 0.5) : v;
};

/** `warmth`: given, so the bots that come in together spread across the colours (body hue is warmth). */
export function newBrain(warmth = leaning()): Brain {
  return {
    warmth,
    guard: leaning(),
    visibility: leaning(),
    comparison: leaning(),
    pace: between(1.2, 3.2),
    startAt: null,
    nextAt: 0,
    look: {
      a1: between(40, 110), w1: between(0.45, 0.9), p1: between(0, Math.PI * 2),
      a2: between(10, 35), w2: between(1.1, 1.9), p2: between(0, Math.PI * 2),
      a3: between(8, 28), w3: between(0.3, 0.8), p3: between(0, Math.PI * 2),
    },
    lookAfter: between(0, 9000),
    tapAfter: between(2000, 10_000),
    tapRate: between(0.6, 2),
    steer: {
      x1: between(0.22, 0.4), x2: between(0.6, 1.1), px1: between(0, Math.PI * 2), px2: between(0, Math.PI * 2),
      y1: between(0.25, 0.5), y2: between(0.7, 1.3), py1: between(0, Math.PI * 2), py2: between(0, Math.PI * 2),
      w: between(0.08, 0.2), pw: between(0, Math.PI * 2),
    },
  };
}

/** Where its feed is called: a few seconds after the phones ring, like someone typing a name. */
export const startDelay = () => between(3000, 14_000);
/** The wait before its next gesture. */
export const feedGap = (brain: Brain) => brain.pace * between(0.5, 1.5) * 1000;

/** What it does at `t` ms into its feed: a post scrolls by, it lingers, and maybe it reacts. */
export function feedStep(brain: Brain, t: number): FeedEvent[] {
  const at = Math.min(FEED_MS, Math.round(t));
  const event = (kind: FeedEvent["kind"], tag: FeedTag, extra: Partial<FeedEvent> = {}): FeedEvent =>
    ({ id: randomUUID(), kind, tag, t: at, ...extra });
  const gesture = (kind: FeedEvent["kind"], tag: FeedTag) => event(kind, tag, { intent: true });
  const roll = Math.random();
  const tag: FeedTag = roll < 0.24 ? "friend" : roll < 0.4 ? "stranger" : roll < 0.55 ? "self"
    : roll < 0.75 ? "brag" : roll < 0.92 ? "mood" : "hate";
  const events = [event("scroll", tag)];
  const yes = (p: number) => Math.random() < p;
  switch (tag) {
    case "friend":
      if (yes(brain.warmth)) events.push(gesture(yes(0.5) ? "tap" : yes(0.5) ? "reply" : "like", "friend"));
      else events.push(gesture(yes(0.6) ? "ignore" : "close", "friend"));
      break;
    case "stranger":
      events.push(gesture(yes(brain.guard) ? (yes(0.7) ? "decline" : "ignore") : "accept", "stranger"));
      break;
    case "self":
      if (yes(brain.visibility)) events.push(gesture("tap", "self"));
      if (yes(brain.visibility * 0.35)) events.push(gesture("post", "self"));
      break;
    case "brag":
      events.push(event("dwell", "brag", { ms: Math.round(between(600, 1200) + brain.comparison * between(1500, 4000)) }));
      if (yes(brain.comparison * 0.5)) events.push(gesture("like", "brag"));
      if (yes(brain.comparison * 0.4)) events.push(event("story", "brag", { ms: Math.round(between(1500, 5000)) }));
      break;
    case "mood":
      events.push(event("dwell", "mood", { ms: Math.round(between(700, 3000)), hue: Math.random() }));
      if (yes(0.3)) events.push(gesture("like", "mood"));
      break;
    case "hate":
      events.push(event("dwell", "hate", { ms: Math.round(between(500, 2000)) }));
      if (yes((1 - brain.warmth) * 0.5)) events.push(gesture(yes(0.6) ? "like" : "share", "hate"));
      break;
  }
  return events;
}

/** A whole feed at once, for a bot that comes in after the feed (it grows up from it straight away). */
export function wholeFeed(brain: Brain): FeedEvent[] {
  const events: FeedEvent[] = [];
  for (let t = feedGap(brain); t < FEED_MS; t += feedGap(brain)) events.push(...feedStep(brain, t));
  return events;
}

/** Where it looks at `s` seconds of the bot clock: swinging around, through its front glass now and then. */
export function lookAt(brain: Brain, s: number) {
  const { a1, w1, p1, a2, w2, p2, a3, w3, p3 } = brain.look;
  return {
    yaw: a1 * Math.sin(w1 * s + p1) + a2 * Math.sin(w2 * s + p2),
    pitch: a3 * Math.sin(w3 * s + p3),
  };
}

/**
 * Its joystick at `s` seconds of the bot clock, like a visitor's (within the unit circle):
 * long sweeps across the tank and back, never resting, so it keeps swimming the whole time.
 */
export function steerAt(brain: Brain, s: number) {
  const { x1, x2, px1, px2, y1, y2, py1, py2, w, pw } = brain.steer;
  const push = 0.75 + 0.25 * Math.sin(w * s + pw);
  let x = 0.85 * Math.sin(x1 * s + px1) + 0.35 * Math.sin(x2 * s + px2);
  let y = 0.6 * Math.sin(y1 * s + py1) + 0.3 * Math.sin(y2 * s + py2);
  const length = Math.hypot(x, y);
  // Through the middle the swings cross zero together: never let it stop there.
  const want = push * Math.max(0.55, Math.min(1, length));
  if (length > 1e-3) {
    x = (x / length) * want;
    y = (y / length) * want;
  }
  return { x, y };
}
