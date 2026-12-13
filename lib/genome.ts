// Inputs → Genome. Runs on the server (server/index.ts imports it with .ts).
// The betta's looks come from the card's own scores (lib/stats.ts feedAxes),
// so the fish and its card always say the same thing:
//
//   hue         warmth: cold blue → violet → warm red-orange
//   saturation  always full: every betta reads vivid, whatever it did
//   finLength   flaring, as a betta does at a rival: comparing with others
//               (comparison) and showing off (visibility)
//
// boundary and sociability (how it moves in the open tank) still read the feed directly.
// Every axis falls back to the middle when the visitor gave no signal for it.
// The weights are first guesses; tune them after watching real runs.

import type { FeedEvent, Genome } from "./protocol.ts";
import { feedAxes, feedStats } from "./stats.ts";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** a / (a + b) with a neutral prior, so one event doesn't pin an axis to 0 or 1. */
const ratio = (a: number, b: number, prior = 1) => (a + prior * 0.5) / (a + b + prior);
/** Warmth 0 → this hue (blue), 1 → COLD_HUE + HUE_SPAN (red-orange), through violet. */
const COLD_HUE = 0.62;
const HUE_SPAN = 0.43;
/** Comparison's share of the fins; the rest is visibility. */
const FIN_COMPARISON = 0.6;

/** What the visitor did in the feed. */
export function genomeFromFeed(events: FeedEvent[]): Genome {
  const count = (kind: FeedEvent["kind"], tag?: FeedEvent["tag"]) =>
    events.filter((e) => e.kind === kind && (tag === undefined || e.tag === tag)).length;
  const { warmth, visibility, comparison } = feedAxes(feedStats(events));

  const hue = (COLD_HUE + warmth * HUE_SPAN) % 1;
  // Every betta vivid: colour says how warm it is, never how faint.
  const saturation = 1;
  const finLength = FIN_COMPARISON * comparison + (1 - FIN_COMPARISON) * visibility;

  // boundary: keeping strangers out.
  const keepOut = count("decline", "stranger") + count("ignore", "stranger") * 0.5;
  const letIn = count("accept", "stranger");
  const boundary = ratio(keepOut, letIn, 2);

  // sociability: answering friends vs letting everything slide.
  const answered = count("tap", "friend") + count("reply", "friend");
  const ignoredAll = count("ignore");
  const sociability = ratio(answered * 2, ignoredAll, 3);

  return { hue, saturation: clamp(saturation), finLength: clamp(finLength), boundary: clamp(boundary), sociability: clamp(sociability) };
}

/** Euclidean distance in the 5 axes (hue taken around the circle), 0 … ~2.2. */
export function genomeDistance(a: Genome, b: Genome): number {
  const dh = Math.min(Math.abs(a.hue - b.hue), 1 - Math.abs(a.hue - b.hue)) * 2;
  return Math.hypot(dh, a.saturation - b.saturation, a.finLength - b.finLength, a.boundary - b.boundary, a.sociability - b.sociability);
}
