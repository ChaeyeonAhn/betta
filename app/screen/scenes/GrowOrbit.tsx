"use client";

// A fry growing up (protocol GROW_MS), kept simple: from `from`, a few of the
// icons its visitor's feed gave (wake.ts growIcons) fade in on a level circle
// around it, turning slowly about the fish's vertical axis (passing in front
// of it and behind, like a carousel), then shrink into the middle in one slow move, and it
// becomes the adult (GridTank shows the genome at that moment). Drawn in the
// cell's group, so the phone (close up) and the projection (small) see the same.

import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import { SRGBColorSpace, type Sprite, TextureLoader } from "three";
import { iconAspect, iconUrl } from "@/app/_components/surfaceIconImages";
import { GROW_MS, type ReactionKind } from "@/lib/protocol";

const GROW_S = GROW_MS / 1000;
/** The icons fade in over this long. */
const FADE_IN_S = 1;
/** Then they go round; from here they shrink into the middle until GROW_S. */
const SHRINK_S = GROW_S - 3;
/** Turns per second: slow. */
const TURN = 0.12;
const RADIUS = 0.34;
const ICON = 0.08;

export function GrowOrbit({ from, kinds, side }: { from: number; kinds: ReactionKind[]; side: number }) {
  return (
    <Suspense fallback={null}>
      {kinds.map((kind, i) => (
        <OrbitIcon key={i} kind={kind} phase={(i / kinds.length) * Math.PI * 2} from={from} side={side} />
      ))}
    </Suspense>
  );
}

const ease = (t: number) => t * t * (3 - 2 * t);

function OrbitIcon({ kind, phase, from, side }: { kind: ReactionKind; phase: number; from: number; side: number }) {
  const sprite = useRef<Sprite>(null);
  const texture = useLoader(TextureLoader, iconUrl(kind));
  useLayoutEffect(() => {
    if (texture.colorSpace === SRGBColorSpace) return;
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }, [texture]);

  useFrame(() => {
    const object = sprite.current;
    if (!object) return;
    const t = (Date.now() - from) / 1000;
    object.visible = t >= 0 && t < GROW_S;
    if (!object.visible) return;
    // One level circle about the fish's vertical axis, at one slow speed.
    const angle = phase + Math.PI * 2 * TURN * t;
    const shrink = ease(Math.min(1, Math.max(0, (t - SHRINK_S) / (GROW_S - SHRINK_S))));
    const radius = side * RADIUS * (1 - shrink);
    object.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    const width = side * ICON * (1 - shrink);
    object.scale.set(width, width / iconAspect(kind), 1);
    object.material.opacity = Math.min(1, t / FADE_IN_S);
  });

  return (
    <sprite ref={sprite} visible={false} renderOrder={4}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}
