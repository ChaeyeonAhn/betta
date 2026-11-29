// The grid's wake (lib/protocol.ts WAKE_BEATS) and each betta's reveal, as the
// projection and the phones both draw them: who glows which colour, when a
// betta shows, when the phone swims in, when the placeholder breaks out.

import { useEffect, useMemo, useState } from "react";
import { WAKE_BEAT_MS, type PlayerView, type Wake } from "@/lib/protocol";

/** In the `enter` beat the phone's camera waits outside a moment, then swims in over ENTER_MS. */
export const ENTER_DELAY_MS = 2500;
export const ENTER_MS = (WAKE_BEAT_MS.enter ?? 6000) - ENTER_DELAY_MS;

/**
 * The placeholder's breakout, ms into the `escape` beat: a crack at each of
 * these (cracks.ts draws one more line each), a still moment, then the glass
 * gives way at ESCAPE_BREAK_MS and the fish is out.
 */
export const ESCAPE_CRACKS_MS = [1200, 2600, 3700, 4600, 5300, 5900];
export const ESCAPE_BREAK_MS = 7200;

function hash01(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * A visitor's neon colour. Seats are handed out at random, and each seat's hue
 * steps round the wheel by the golden ratio from a start the round picks, so
 * no two match, a seat keeps its colour as others arrive, and the projection
 * and every phone agree without asking the server.
 */
export function neonColor(roundId: string, slot: number) {
  const hue = (hash01(roundId) + slot * 0.6180339887) % 1;
  return `hsl(${Math.round(hue * 360)}, 100%, 62%)`;
}

/** Local epoch ms the placeholder's breakout began: during `escape`; 0 once it is long done (`go`); else null. */
export function escapeFrom(wake: Wake | null | undefined, clockOffset: number) {
  if (wake?.beat === "escape") return wake.at - clockOffset;
  return wake?.beat === "go" ? 0 : null;
}

/**
 * The ids whose betta has been revealed by now (`revealAt`, on this device's
 * clock), re-rendering at the next reveal. Until then a betta stays a grey fry.
 */
export function useRevealed(players: readonly PlayerView[], clockOffset: number) {
  const [now, setNow] = useState(() => Date.now());
  const pending = players
    .map((p) => (p.revealAt === null ? Infinity : p.revealAt - clockOffset))
    .filter((at) => at > now && Number.isFinite(at));
  const next = pending.length ? Math.min(...pending) : null;
  useEffect(() => {
    if (next === null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [next]);
  const key = players.map((p) => `${p.id}:${p.revealAt}`).join(",");
  return useMemo(() => new Set(players
    .filter((p) => p.revealAt !== null && p.revealAt - clockOffset <= now)
    .map((p) => p.id)),
  [key, now, clockOffset]);
}
