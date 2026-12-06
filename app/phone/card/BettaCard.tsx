"use client";

// Open stage, after the visitor's OPEN_MS with the console: their betta card,
// two pages side by side to swipe between (composeCard.ts draws both):
// the betta's profile, and its social hexagon with the live betta in the middle;
// a "?" on the hexagon opens what each axis means.
// Save / Share hand out both PNGs (iOS goes through the share sheet, which has
// "Save Image"). The betta also stays in the tank on the projection, and the
// pages are redrawn when its numbers change (meetings keep counting).

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { BettaStats, Genome } from "@/lib/protocol";
import { AXES } from "@/lib/stats";
import { AXIS_MEANING, CARD, composeProfile, composeSocial } from "./composeCard";
import styles from "./BettaCard.module.css";

const CardSnapshot = dynamic(() => import("./CardSnapshot").then((module) => module.CardSnapshot), { ssr: false });
const CardFish = dynamic(() => import("./CardFish").then((module) => module.CardFish), { ssr: false });

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Card pixels → CSS, relative to the card's width. */
const at = (props: Record<string, number>) =>
  Object.fromEntries(Object.entries(props).map(([key, value]) => [key, `calc(${value} * var(--u))`])) as CSSProperties;

export const NO_STATS: BettaStats = {
  likes: 0, dismissed: 0, scrolled: 0, opened: 0, replied: 0, posted: 0, shared: 0,
  friendAnswered: 0, friendIgnored: 0, strangerKeptOut: 0, strangerLetIn: 0, selfLooked: 0, bragAttention: 0,
  taps: 0, met: 0, breakRank: null, cells: 0,
};

type Pages = { profile: string; social: string; files: File[] };

/** The name the visitor gave before the feed (FakeFeed keeps it), as they typed it. */
function readName(fallback: string) {
  let name = "";
  try {
    name = localStorage.getItem("betta-name") ?? "";
  } catch {
    // No storage: the fallback.
  }
  return name.trim() || fallback;
}

export function BettaCard({ genome, playerId, name, stats }: {
  genome: Genome;
  playerId: string;
  /** Used when the visitor gave no name. */
  name: string;
  stats: BettaStats | null;
}) {
  const [fish, setFish] = useState<ImageBitmap | null>(null);
  const [pages, setPages] = useState<Pages | null>(null);
  const [failed, setFailed] = useState(false);
  const [date] = useState(() => new Date());
  const [shown] = useState(() => readName(name));
  const [page, setPage] = useState(0);
  const [explained, setExplained] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const numbers = stats ?? NO_STATS;
  const key = JSON.stringify(numbers);

  const shoot = async (blob: Blob) => {
    try {
      setFish(await createImageBitmap(blob));
    } catch {
      setFailed(true);
    }
  };

  // Draw both pages (and the saved social page, with its still betta) whenever the numbers change.
  useEffect(() => {
    if (!fish) return;
    let cancelled = false;
    const input = { fish, genome, stats: JSON.parse(key) as BettaStats, name: shown, seed: playerId, date };
    Promise.all([composeProfile(input), composeSocial(input, false), composeSocial(input, true)])
      .then(([profile, social, socialSaved]) => {
        if (cancelled) return;
        const base = shown.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "betta";
        setPages((old) => {
          if (old) {
            URL.revokeObjectURL(old.profile);
            URL.revokeObjectURL(old.social);
          }
          return {
            profile: URL.createObjectURL(profile),
            social: URL.createObjectURL(social),
            files: [
              new File([profile], `betta-${base}-profile.png`, { type: "image/png" }),
              new File([socialSaved], `betta-${base}-social.png`, { type: "image/png" }),
            ],
          };
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, [fish, genome, key, shown, playerId, date]);

  const files = pages?.files ?? [];
  const canShare = files.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files });

  const share = async () => {
    try {
      await navigator.share({ files, title: "My betta", text: "My betta, from betta project." });
    } catch {
      // Closing the share sheet rejects; nothing to do.
    }
  };

  const save = () => {
    if (!files.length) return;
    if (canShare && isIOS()) {
      void share();
      return;
    }
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const go = (to: number) => strip.current?.scrollTo({ left: to * strip.current.clientWidth, behavior: "smooth" });
  const { fish: box } = CARD;
  return (
    <main className={styles.root}>
      <div className={styles.stage}>
        <div className={styles.column}>
          <div ref={strip} className={styles.strip}
            onScroll={(event) => {
              const el = event.currentTarget;
              setPage(Math.round(el.scrollLeft / el.clientWidth));
            }}>
            <article className={styles.card} aria-label="Betta profile">
              {pages && <img className={styles.page} src={pages.profile} alt="" />}
            </article>
            <article className={styles.card} aria-label="Betta social graph">
              <div className={styles.inner}>
                {pages && <img className={styles.page} src={pages.social} alt="" />}
                <div className={styles.fish} style={at({ left: box.x, top: box.y, width: box.w, height: box.h })}>
                  <CardFish genome={genome} playerId={playerId} />
                </div>
                <button type="button" className={styles.help} aria-label="what the axes mean"
                  style={at({ right: CARD.frame + 28, top: CARD.frame + 28 })} onClick={() => setExplained(true)}>?</button>
              </div>
            </article>
          </div>
          <div className={styles.dots} role="tablist">
            {[0, 1].map((i) => (
              <button key={i} type="button" role="tab" aria-selected={page === i} aria-label={i ? "social graph" : "profile"}
                className={styles.dot} onClick={() => go(i)} />
            ))}
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.button} disabled={!files.length} onClick={save}>Save</button>
            {canShare && <button type="button" className={styles.button} onClick={share}>Share</button>}
          </div>
        </div>
      </div>
      {explained && (
        <div className={styles.explain} role="dialog" aria-modal aria-label="what the axes mean" onClick={() => setExplained(false)}>
          <dl className={styles.meanings}>
            {AXES.map((axis) => (
              <div key={axis}>
                <dt>{axis.toUpperCase()}</dt>
                <dd>{AXIS_MEANING[axis]}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {!fish && !failed && <CardSnapshot genome={genome} playerId={playerId} onShot={shoot} />}
    </main>
  );
}
