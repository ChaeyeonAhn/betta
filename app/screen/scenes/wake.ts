// The grid's wake (lib/protocol.ts WAKE_BEATS) and each betta's reveal, as the
// projection and the phones both draw them: who glows which colour, when a
// betta shows, when the phone swims in, when the placeholder breaks out.

import { useEffect, useMemo, useState } from "react";
import { ESCAPE_BREAK_MS, GROW_MS, WAKE_BEAT_MS, type BettaStats, type PlayerView, type ReactionKind, type Wake } from "@/lib/protocol";

/** In the `enter` beat the phone's camera waits outside a moment, then swims in over ENTER_MS. */
export const ENTER_DELAY_MS = 2500;
export const ENTER_MS = (WAKE_BEAT_MS.enter ?? 6000) - ENTER_DELAY_MS;

/**
 * The placeholder's breakout, ms into the `escape` beat: a crack at each of
 * these (cracks.ts draws one more line each), coming faster and faster (1.6 s
 * apart, then 0.4 s), then the glass gives way at ESCAPE_BREAK_MS (lib/protocol.ts,
 * where `escape` ends) and the fish is out.
 */
export const ESCAPE_CRACKS_MS = [1100, 2700, 3800, 4600, 5150, 5550];
export { ESCAPE_BREAK_MS };
/** Its swim to the glass after that, this many times slower than a visitor's freed betta. */
export const ESCAPE_SLOWER = 1.5;

function hash01(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * A visitor's neon colour: the hue the server picked as their feed ended
 * (`neon`: far from everyone else's, farthest from bettas that look alike), so
 * the projection and their phone agree. Before that (it isn't shown yet), the
 * seat's hue stepped round the wheel by the golden ratio from a start the round picks.
 */
export function neonColor(roundId: string, slot: number, neon: number | null = null) {
  const hue = neon ?? (hash01(roundId) + slot * 0.6180339887) % 1;
  return `hsl(${Math.round(hue * 360)}, 100%, 62%)`;
}

/**
 * Local epoch ms the placeholder's breakout began, during `escape` and `go`
 * (which starts as it breaks out, so its swim to the glass goes on); else null.
 */
export function escapeFrom(wake: Wake | null | undefined, clockOffset: number) {
  if (wake?.beat === "escape") return wake.at - clockOffset;
  return wake?.beat === "go" ? wake.at - ESCAPE_BREAK_MS - clockOffset : null;
}

/**
 * The ids whose betta has been revealed by now (`revealAt`, on this device's
 * clock), re-rendering at the next reveal. Until then a betta stays a grey fry.
 */
export function useRevealed(players: readonly PlayerView[], clockOffset: number) {
  const [now, setNow] = useState(() => Date.now());
  const pending = players
    .map((p) => (p.revealAt === null ? Infinity : p.revealAt - clockOffset + GROW_MS))
    .filter((at) => at > now && Number.isFinite(at));
  const next = pending.length ? Math.min(...pending) : null;
  useEffect(() => {
    if (next === null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [next]);
  const key = players.map((p) => `${p.id}:${p.revealAt}`).join(",");
  return useMemo(() => new Set(players
    .filter((p) => p.revealAt !== null && p.revealAt - clockOffset + GROW_MS <= now)
    .map((p) => p.id)),
  [key, now, clockOffset]);
}

const MAX_GROW_ICONS = 6;

/**
 * The icons that circle a fry as it grows: the reactions its visitor's feed
 * gave the projection (server reactionFor), roughly in proportion, at most
 * MAX_GROW_ICONS, taking turns so every kind they made shows at least once.
 */
export function growIcons(stats: BettaStats | null): ReactionKind[] {
  const counts: [ReactionKind, number][] = stats ? [
    ["heart", stats.likes],
    ["happy", stats.opened],
    ["message", stats.replied],
    ["share", stats.posted + (stats.shared ?? 0)],
    ["mad", stats.strangerKeptOut],
    ["sad", stats.dismissed],
    ["serious", Math.ceil(stats.scrolled / 8)],
  ] : [];
  const left = counts.filter(([, n]) => n > 0).map(([kind, n]) => ({ kind, n }));
  const icons: ReactionKind[] = [];
  while (icons.length < MAX_GROW_ICONS && left.some((k) => k.n > 0)) {
    for (const k of left) {
      if (k.n <= 0 || icons.length >= MAX_GROW_ICONS) continue;
      icons.push(k.kind);
      k.n -= 1;
    }
  }
  return icons.length ? icons : ["serious", "serious", "serious"];
}
