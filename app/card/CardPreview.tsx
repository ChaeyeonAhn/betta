"use client";

import { useEffect, useState } from "react";
import { BettaCard } from "@/app/phone/card/BettaCard";
import type { BettaStats, Genome } from "@/lib/protocol";

export function CardPreview() {
  // Random on the client only, so the server render never disagrees with it.
  const [sample, setSample] = useState<{ genome: Genome; id: string; stats: BettaStats } | null>(null);
  useEffect(() => {
    const r = Math.random;
    const n = (max: number) => Math.floor(r() * (max + 1));
    setSample({
      id: `preview-${r().toString(36).slice(2, 8)}`,
      genome: { hue: r(), saturation: r(), finLength: r(), boundary: r(), sociability: r() },
      stats: {
        likes: n(14), dismissed: n(10), scrolled: n(60), opened: n(12), replied: n(5), posted: n(3), shared: n(4),
        friendAnswered: n(8), friendIgnored: n(8), piledOn: n(4), strangerKeptOut: n(5), strangerLetIn: n(5), selfLooked: n(5), bragAttention: n(25),
        taps: n(60), met: n(14), breakRank: r() < 0.2 ? null : 1 + n(7), cells: 8,
      },
    });
  }, []);
  if (!sample) return <main style={{ position: "fixed", inset: 0, background: "#000" }} />;
  return <BettaCard genome={sample.genome} playerId={sample.id} name="preview" stats={sample.stats} />;
}
