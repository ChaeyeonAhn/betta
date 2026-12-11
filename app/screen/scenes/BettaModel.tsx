"use client";

import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Color, type Group, MathUtils, MeshStandardMaterial, SRGBColorSpace, TextureLoader } from "three";
import type { Genome } from "@/lib/protocol";
import { bettaBodyColor, createBettaMaterial, MAX_MARKS } from "./bettaMaterial";
import { BODY_REST_PITCH, body, eyeball, fins, pairedFins } from "./bettaMesh";

const ATLAS = "/betta-uv.webp";
const eye = new MeshStandardMaterial({ color: "#110c25", roughness: 0.22 });
const grayEye = new Color("#151515");
const grayEyeRim = new Color("#929292");
const eyeRim = new MeshStandardMaterial({ color: "#9d82dc", roughness: 0.38 });
/**
 * Another betta's colour this one carries: `u` along the body (0 tail … 1 nose),
 * `v` toward the back, `size` (1 = a fleck; grows while they stay together),
 * `at` = performance.now() when it appeared.
 */
export type BettaMark = { hue: number; saturation: number; u: number; v: number; size: number; at: number };
const MARK_FADE_MS = 700;

const SWIMS = [
  { travel: 0.16, drift: 0.49, roll: 0.05, turn: 0.13, pulse: 1.0 }, // hover
  { travel: 0.36, drift: 0.70, roll: 0.11, turn: 0.32, pulse: 0.76 }, // slow glide
  { travel: 0.27, drift: 0.85, roll: 0.15, turn: 0.23, pulse: 1.32 }, // short pulses
];

export function useBettaAtlas() {
  const atlas = useLoader(TextureLoader, ATLAS);
  useLayoutEffect(() => {
    if (atlas.colorSpace === SRGBColorSpace) return;
    atlas.colorSpace = SRGBColorSpace;
    atlas.needsUpdate = true;
  }, [atlas]);
  return atlas;
}

/**
 * `growth` (0–1, Mode A's phone): a fry grows into the full fish. Smaller,
 * shorter fins, paler colour. Eases toward the value it is given.
 * `calm`: "drift" glides slowly side to side, level, fins at rest (the card);
 * "still" holds that level side view without moving (the card's picture).
 * `marks`: read every frame; patches of other bettas' colour on the body.
 */
export function BettaModel({ genome, seed, size, followHeading = false, growth, calm, marks, juvenile = false, gray = false, children }: {
  genome: Genome;
  seed: string;
  size: number;
  followHeading?: boolean;
  growth?: number;
  /** Projection fry start grey and gain the adult atlas colours as they mature. */
  juvenile?: boolean;
  /** Grey all over at full size, like the placeholders (the grid's wake). */
  gray?: boolean;
  children?: ReactNode;
  calm?: "drift" | "still";
  marks?: () => readonly BettaMark[] | undefined;
}) {
  const fish = useRef<Group>(null);
  const scaled = useRef<Group>(null);
  const grown = useRef(growth ?? 1);
  const atlas = useBettaAtlas();
  const id = useMemo(() => {
    let hash = 2166136261;
    for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return hash >>> 0;
  }, [seed]);
  const { hue, saturation, finLength, boundary, sociability } = genome;
  // Swimming range and rhythm used to be axes of their own; every betta now sits in the middle.
  const reactivity = 0.5;
  const glide = 0.5;
  const pattern = id % 3;
  const phase = (id % 101) / 16;
  const swim = SWIMS[(id >>> 8) % SWIMS.length];
  // Each fish owns its eye materials, so one fish can fade without the others.
  const [eyeMaterial, eyeRimMaterial] = useMemo(() => [eye.clone(), eyeRim.clone()], []);
  useEffect(() => () => {
    eyeMaterial.dispose();
    eyeRimMaterial.dispose();
  }, [eyeMaterial, eyeRimMaterial]);
  const [skin, membrane] = useMemo(() => {
    const style = { hue, saturation, finLength, pattern, seed: id / 0xffffffff, filler: false };
    return [createBettaMaterial(atlas, style, false), createBettaMaterial(atlas, style, true)];
  }, [atlas, hue, saturation, finLength, pattern, id]);

  useEffect(() => () => {
    skin.material.dispose();
    membrane.material.dispose();
  }, [skin, membrane]);

  // A blank betta (no feed to grow it from) is drawn like the wake's placeholder.
  const white = gray || !!genome.blank;
  useEffect(() => {
    if (!white) return;
    for (const { uniforms } of [skin, membrane]) uniforms.bettaGray.value = 1;
    eyeMaterial.color.copy(grayEye);
    eyeRimMaterial.color.copy(grayEyeRim);
  }, [white, skin, membrane, eyeMaterial, eyeRimMaterial]);

  useFrame(({ clock }, delta) => {
    if (!fish.current) return;
    if (marks) {
      const list = marks() ?? [];
      const now = performance.now();
      for (let i = 0; i < MAX_MARKS; i++) {
        const mark = list[i];
        const slot = skin.uniforms.bettaMarks.value[i];
        if (!mark) {
          slot.z = 0;
          continue;
        }
        // Marks can be replaced (the oldest goes when a fish is full), so the colour follows every frame.
        bettaBodyColor(mark.hue, mark.saturation, skin.uniforms.bettaMarkColors.value[i]);
        slot.set(mark.u, mark.v, Math.min(1, Math.max(0.001, (now - mark.at) / MARK_FADE_MS)), mark.size);
      }
    }
    if (growth !== undefined && scaled.current) {
      // A juvenile's reveal takes a couple of seconds, so the adult shows itself rather than pops in.
      const g = grown.current = MathUtils.damp(grown.current, growth, juvenile ? 1.1 : 2.5, delta);
      const frySize = juvenile ? 0.30 : 0.35;
      scaled.current.scale.setScalar(size * MathUtils.lerp(frySize, 1, g));
      for (const { uniforms } of [skin, membrane]) {
        uniforms.bettaFinLength.value = juvenile
          ? MathUtils.lerp(0.58, 0.72 + finLength * 0.4, g)
          : 0.72 + finLength * 0.4 * g;
        uniforms.bettaStrength.value = (0.44 + saturation * 0.43) * (0.25 + 0.75 * g);
        uniforms.bettaGray.value = juvenile ? 1 - g : 0;
      }
      if (juvenile) {
        eyeMaterial.color.copy(grayEye).lerp(eye.color, g);
        eyeRimMaterial.color.copy(grayEyeRim).lerp(eyeRim.color, g);
      }
    }
    if (calm) {
      membrane.time.value = 0;
      const glideX = calm === "drift" ? Math.sin(clock.elapsedTime * 0.35 + phase) * 0.12 : 0;
      fish.current.position.set(0.24 + glideX, 0, 0);
      fish.current.rotation.set(0, 0, -BODY_REST_PITCH);
      return;
    }
    const time = clock.elapsedTime;
    const drift = time * swim.drift * (0.65 + glide * 0.7) + phase;
    const stroke = time * (2.4 + sociability * 4.2) * swim.pulse * (0.68 + reactivity * 0.64) + phase;
    const room = (1 - boundary * 0.5) * (0.70 + glide * 0.6);
    const thrust = Math.sin(stroke) * 0.045 * swim.pulse;
    membrane.time.value = stroke;
    const roll = Math.sin(stroke * 0.39) * swim.roll;
    if (followHeading) {
      // The parent supplies the heading. Keep the body axis neutral while the fins swim.
      fish.current.rotation.set(roll, 0, -BODY_REST_PITCH);
      return;
    }

    fish.current.position.set(
      0.24 + Math.sin(drift) * swim.travel * room + thrust,
      Math.sin(drift * 1.17) * 0.12 * room,
      Math.sin(drift * 0.94) * 0.24,
    );
    fish.current.rotation.set(
      roll,
      Math.sin(drift * 1.07) * swim.turn,
      0.23 + Math.sin(drift * 1.11) * 0.10 + thrust,
    );
  });

  return (
    <group ref={scaled} scale={juvenile && growth !== undefined ? size * MathUtils.lerp(0.3, 1, grown.current) : size}>
      <group ref={fish} position-x={0.24}>
        <mesh geometry={body} material={skin.material} />
        {fins.map((geometry, i) => <mesh key={geometry.id} geometry={geometry} material={membrane.material} renderOrder={i + 1} />)}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh geometry={eyeball} material={eyeRimMaterial}
              position={[0.352, 0.072, side * 0.035]} scale={[0.031, 0.031, 0.017]} />
            <mesh geometry={eyeball} material={eyeMaterial}
              position={[0.356, 0.074, side * 0.046]} scale={[0.022, 0.022, 0.011]} />
            {pairedFins.map((geometry, i) => (
              <mesh key={geometry.id} geometry={geometry} material={membrane.material} renderOrder={i + 4}
                position={[0, 0, side * (0.035 + i * 0.025)]} rotation={[side * -0.16, 0, 0]} />
            ))}
          </group>
        ))}
        {children}
      </group>
    </group>
  );
}
