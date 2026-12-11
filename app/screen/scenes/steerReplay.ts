// Each visitor's own steering in the open tank, kept while they steer and
// played back once their phone has turned into the betta card, so their betta
// goes on swimming the way they swam it instead of drifting idle while the
// room looks at its cards (Open.tsx).
//
// Only the moments a finger (or a tilt) was actually steering are kept, joined
// up, so the replay is one continuous swim. It starts gently: its hold on the
// betta grows from nothing over REPLAY_EASE_S, the tape running at half speed
// at first and coming up to speed over the same time; it loops, the last
// second blending back into the first.

type Sample = { t: number; x: number; y: number };
type Tape = { samples: Sample[]; lastAt: number | null };

/** Below this a steer is no steer (the stick at rest). */
const ACTIVE = 0.08;
/** A pause in steering is closed up to this long (ms); the first sample sits this far in. */
const MAX_GAP_MS = 200;
const FIRST_MS = 50;
/** At most this many samples per betta (a long open tank at 20 a second). */
const MAX_SAMPLES = 4000;
/** Less steering than this (ms) is not worth replaying: the betta just wanders. */
const MIN_SPAN_MS = 3000;
/** The replay's hold and speed come up over this long (s), from START_RATE speed. */
const REPLAY_EASE_S = 6;
const START_RATE = 0.5;
/** The loop's last stretch (ms) blends back into its start. */
const SEAM_MS = 1000;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** How far into the tape (ms) the replay is `s` seconds after it started: speed START_RATE rising to 1 over REPLAY_EASE_S. */
function playhead(s: number) {
  const e = REPLAY_EASE_S;
  const ramp = (t: number) => START_RATE * t + ((1 - START_RATE) * t * t) / (2 * e);
  return 1000 * (s < e ? ramp(s) : ramp(e) + (s - e));
}

export function createSteerReplay() {
  const tapes = new Map<string, Tape>();
  const started = new Map<string, number>();

  return {
    /** A steer from the visitor (`now`: performance.now()). Kept until their replay starts. */
    record(id: string, x: number, y: number, now: number) {
      if (started.has(id)) return;
      let tape = tapes.get(id);
      if (!tape) tapes.set(id, (tape = { samples: [], lastAt: null }));
      if (Math.hypot(x, y) < ACTIVE) {
        tape.lastAt = null;
        return;
      }
      const step = tape.lastAt === null ? FIRST_MS : Math.min(now - tape.lastAt, MAX_GAP_MS);
      tape.lastAt = now;
      if (tape.samples.length >= MAX_SAMPLES) return;
      tape.samples.push({ t: (tape.samples.at(-1)?.t ?? 0) + step, x, y });
    },

    /** The visitor's phone has become the card: from now their betta swims their tape. */
    start(id: string, now: number) {
      if (!started.has(id)) started.set(id, now);
    },

    /** The replayed steer for `id` at `now`, and how firmly it holds (0–1); null when there is nothing to replay. */
    at(id: string, now: number): { x: number; y: number; strength: number } | null {
      const from = started.get(id);
      const samples = tapes.get(id)?.samples;
      if (from === undefined || !samples || samples.length < 2) return null;
      const first = samples[0];
      const span = samples[samples.length - 1].t - first.t;
      if (span < MIN_SPAN_MS) return null;
      const elapsed = Math.max(0, (now - from) / 1000);
      const into = playhead(elapsed) % span;
      const t = first.t + into;
      // The last sample at or before t.
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (samples[mid].t <= t) lo = mid;
        else hi = mid - 1;
      }
      const a = samples[lo];
      const b = samples[Math.min(lo + 1, samples.length - 1)];
      const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
      let x = a.x + (b.x - a.x) * k;
      let y = a.y + (b.y - a.y) * k;
      const toEnd = span - into;
      if (toEnd < SEAM_MS) {
        const w = toEnd / SEAM_MS;
        x = first.x + (x - first.x) * w;
        y = first.y + (y - first.y) * w;
      }
      return { x, y, strength: smooth(Math.min(1, elapsed / REPLAY_EASE_S)) };
    },

    /** A betta that left the tank. */
    forget(id: string) {
      tapes.delete(id);
      started.delete(id);
    },
  };
}
