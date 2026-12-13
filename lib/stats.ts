// What a visitor did, counted: for the two pages of their betta card. Runs on
// the server (feedStats, from the feed it already keeps) and on the phone
// (socialAxes, profile numbers). Erasable TypeScript, imported with .ts.

import type { BettaStats, FeedEvent, Genome } from "./protocol.ts";

/** The feed's part of BettaStats, counted once when the feed ends. */
export function feedStats(events: FeedEvent[]) {
  const n = (test: (e: FeedEvent) => boolean) => events.filter(test).length;
  const of = (kind: FeedEvent["kind"], tag?: FeedEvent["tag"]) => n((e) => e.kind === kind && (tag === undefined || e.tag === tag));
  const ms = (test: (e: FeedEvent) => boolean) => events.filter(test).reduce((sum, e) => sum + (e.ms ?? 0), 0);
  // Looking in on others: seconds on brag posts, and every story watched.
  const looking = ms((e) => (e.kind === "dwell" && e.tag === "brag") || e.kind === "story");
  // On a hate post, liking, sharing or commenting is joining in: counted apart, never as a plain like.
  const plain = (kind: FeedEvent["kind"]) => n((e) => e.kind === kind && e.tag !== "hate");
  return {
    likes: plain("like"),
    // Every × and Close the visitor pressed (a banner timing out isn't a press).
    dismissed: n((e) => e.intent === true && (e.kind === "ignore" || e.kind === "close")),
    scrolled: of("scroll"),
    opened: of("tap"),
    replied: plain("reply"),
    posted: of("post"),
    shared: plain("share"),
    friendAnswered: of("tap", "friend") + of("reply", "friend") + of("like", "friend"),
    friendIgnored: of("ignore", "friend") + of("close", "friend"),
    piledOn: of("like", "hate") + of("share", "hate") + of("reply", "hate"),
    strangerKeptOut: of("decline", "stranger") + of("ignore", "stranger"),
    strangerLetIn: of("accept", "stranger") + of("tap", "stranger"),
    selfLooked: of("tap", "self"),
    bragAttention: Math.round(looking / 1000) + of("like", "brag") * 2 + of("tap", "brag"),
  };
}

export type FeedStats = ReturnType<typeof feedStats>;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** a / (a + b), pulled toward ½ by `prior` events so one gesture doesn't decide it. */
const ratio = (a: number, b: number, prior: number) => (a + prior / 2) / (a + b + prior);
/** 0 → 0, `half` → ½, rising toward 1. */
const saturate = (v: number, half: number) => v / (v + half);

/**
 * The six axes of the card's social graph, each 0–1. Each is read from a
 * different part of what the visitor did, so no two move together by construction:
 *
 *   warmth      friends' notices: answered (opened, replied, liked) vs let go,
 *               or joining in on a hate post (liked, shared, commented)
 *   guard       strangers' requests: kept out (declined, ignored) vs let in
 *   visibility  news about themselves opened, and posts made
 *   comparison  attention on others' best moments (brag posts: seconds, likes,
 *               opens) and on their stories (seconds)
 *
 * The betta's looks come from the same scores (lib/genome.ts): its colour from
 * warmth, its fins from comparison and visibility.
 *   contact     meetings with other bettas in the open tank
 *   drive       taps on the glass in the grid (their own or a helped one's)
 */
export const AXES = ["warmth", "guard", "visibility", "comparison", "contact", "drive"] as const;
export type Axis = (typeof AXES)[number];

/** The axes the feed alone decides: the card's, and the betta's looks (lib/genome.ts). */
export function feedAxes(stats: FeedStats) {
  return {
    warmth: clamp(ratio(stats.friendAnswered, stats.friendIgnored + stats.piledOn, 2)),
    guard: clamp(ratio(stats.strangerKeptOut, stats.strangerLetIn, 2)),
    visibility: clamp(saturate(stats.selfLooked + stats.posted * 2, 3)),
    comparison: clamp(saturate(stats.bragAttention, 8)),
  };
}

export function socialAxes(stats: BettaStats): Record<Axis, number> {
  return {
    ...feedAxes(stats),
    contact: clamp(saturate(stats.met, 5)),
    drive: clamp(saturate(stats.taps, 20)),
  };
}

function seeded(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * Followers and following from how close the betta keeps to others: following
 * grows with how much it reaches out (sociability, likes, meetings), followers
 * with how much it is seen and met (sociability, fins, meetings). A little
 * jitter per betta so two alike don't print the same numbers.
 */
export function followCounts(genome: Genome, stats: BettaStats, seed: string) {
  const r = seeded(seed);
  const following = Math.round((30 + genome.sociability * 520 + stats.likes * 6 + stats.met * 9) * (0.9 + r() * 0.2));
  const followers = Math.round((18 + genome.sociability * 380 + genome.finLength * 420 + stats.met * 14 + stats.posted * 25) * (0.85 + r() * 0.3));
  return { followers, following };
}

/**
 * Bios as someone like that would write their own profile's intro, not a
 * description of them: the self-label a person leaning that way puts up
 * ("introvert diaries"), short, a little self-aware, one emoji.
 */
const BIOS: Record<Axis, [high: string, low: string]> = {
  warmth: ["golden retriever energy. i always text back 🐶", "brutally honest. no filter 💀"],
  guard: ["close friends only 🔒", "open book. say hi 👋"],
  visibility: ["main character era ✨", "lurker since forever 👀"],
  comparison: ["chronically online, chronically comparing 📱", "offline is the new online 🌿"],
  contact: ["extrovert. people person. never home 🎉", "introvert diaries 📖"],
  drive: ["gym, grind, repeat 💪", "professional napper 😴"],
};

/** One line for the profile, in the betta's own voice: its most marked trait, whichever way it leans. */
export function bio(axes: Record<Axis, number>) {
  const [axis, value] = (Object.entries(axes) as [Axis, number][])
    .sort((a, b) => Math.abs(b[1] - 0.5) - Math.abs(a[1] - 0.5))[0];
  return BIOS[axis][value >= 0.5 ? 0 : 1];
}

/** A follower count as Instagram prints it: 1,204 · 12.4k. */
export function compact(n: number) {
  return n >= 10_000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : n.toLocaleString("en-US");
}
