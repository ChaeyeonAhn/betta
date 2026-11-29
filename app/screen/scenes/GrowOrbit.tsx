"use client";

// A fry growing up (protocol GROW_MS): from `from`, the icons its visitor's
// feed gave (wake.ts growIcons) pop in one by one around it and circle it on a
// tilted ring, faster and closer, until they sink into it with a flash, and it
// turns into the adult (GridTank shows the genome at that moment). Drawn in the
// cell's group, so the phone (close up) and the projection (small) see the same.

import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, CanvasTexture, SRGBColorSpace, type Sprite, TextureLoader } from "three";
import { iconAspect, iconUrl } from "@/app/_components/surfaceIconImages";
import { GROW_MS, type ReactionKind } from "@/lib/protocol";

const GROW_S = GROW_MS / 1000;
/** The icons arrive over this long, one after another. */
const ARRIVE_S = 2.2;
/** From here the ring closes in on the fish. */
const CLOSE_S = GROW_S - 2;
/** The flash as they sink in, after GROW_S. */
const FLASH_S = 0.9;
const ICON = 0.13;

export function GrowOrbit({ from, kinds, side }: { from: number; kinds: ReactionKind[]; side: number }) {
  return (
    <Suspense fallback={null}>
      {kinds.map((kind, i) => (
        <OrbitIcon key={i} kind={kind} index={i} count={kinds.length} from={from} side={side} />
      ))}
      <Flash from={from} side={side} />
    </Suspense>
  );
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function OrbitIcon({ kind, index, count, from, side }: {
  kind: ReactionKind;
  index: number;
  count: number;
  from: number;
  side: number;
}) {
  const sprite = useRef<Sprite>(null);
  const texture = useLoader(TextureLoader, iconUrl(kind));
  useLayoutEffect(() => {
    if (texture.colorSpace === SRGBColorSpace) return;
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }, [texture]);
  const phase = (index / count) * Math.PI * 2;
  const arrive = (index / count) * ARRIVE_S;

  useFrame(() => {
    const object = sprite.current;
    if (!object) return;
    const t = (Date.now() - from) / 1000;
    object.visible = t >= arrive && t < GROW_S;
    if (!object.visible) return;
    // Turns speed up as it goes: about five times round in all.
    const angle = phase + Math.PI * 2 * (0.22 * t + 0.11 * t * t);
    const closing = smooth(Math.min(1, Math.max(0, (t - CLOSE_S) / (GROW_S - CLOSE_S))));
    const radius = side * 0.36 * (1 - closing);
    const bob = Math.sin(t * 2.3 + index) * side * 0.025;
    object.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.32 + bob, Math.sin(angle) * radius * 0.7);
    const pop = Math.min(1, (t - arrive) * 5);
    const width = side * ICON * (0.55 + 0.45 * pop) * (1 - closing * 0.85);
    object.scale.set(width, width / iconAspect(kind), 1);
    object.material.opacity = pop;
  });

  return (
    <sprite ref={sprite} visible={false} renderOrder={4}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

/** A soft white glow, drawn once. */
let glow: CanvasTexture | null = null;
function glowTexture() {
  if (glow) return glow;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glow = new CanvasTexture(canvas);
  return glow;
}

function Flash({ from, side }: { from: number; side: number }) {
  const sprite = useRef<Sprite>(null);
  const texture = useMemo(glowTexture, []);
  useFrame(() => {
    const object = sprite.current;
    if (!object) return;
    const t = (Date.now() - from) / 1000 - GROW_S + 0.15;
    object.visible = t >= 0 && t < FLASH_S;
    if (!object.visible) return;
    const k = t / FLASH_S;
    object.scale.setScalar(side * (0.2 + 0.9 * smooth(Math.min(1, k * 1.6))));
    object.material.opacity = 0.9 * (1 - k) * (1 - k);
  });
  return (
    <sprite ref={sprite} visible={false} renderOrder={5}>
      <spriteMaterial map={texture} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}
