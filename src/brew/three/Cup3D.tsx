import { useEffect, useMemo } from "react";
import type { Size } from "../../recipes/types";
import { cupLayers } from "../art/cupLayers";
import type { Cup } from "../engine/types";
import { GAME } from "../play/gameTheme";
import {
  COUNTER_Y,
  CUP_STAND_Z,
  cupHeight,
  cupMeshLayers,
  type CupSegment,
} from "./bench";
import { CLEAR_LOOK, cupShell, WET_LOOK } from "./look";
import { cupIceGeometry, cupToppingGeometry, liquidGeometry } from "./pieces";
import { Shadows } from "./Room3D";

export type Cup3DProps = {
  cup: Cup;
  x: number;
  y?: number;
  z?: number;
  glow?: boolean;
};

const CUP_RADII = {
  M: { bottom: 0.11, top: 0.145 },
  L: { bottom: 0.13, top: 0.175 },
} as const;

const CUP_SHELL = {
  M: cupShell(CUP_RADII.M.top, CUP_RADII.M.bottom, cupHeight("M")),
  L: cupShell(CUP_RADII.L.top, CUP_RADII.L.bottom, cupHeight("L")),
};
const cupShadow = (r: number) => [
  { x: 0, y: 0.005, z: r * 0.12, w: r * 3.2, d: r * 3, round: true },
];
const CUP_SHADOW = {
  M: cupShadow(CUP_RADII.M.bottom),
  L: cupShadow(CUP_RADII.L.bottom),
};

const FLOAT_DEEP = 0.045;
const FLOAT_OVER = 0.012;

function cupContents(segments: CupSegment[], size: Size, hasIce: boolean) {
  const { bottom, top } = CUP_RADII[size];
  const height = cupHeight(size);
  const radiusAt = (y: number) =>
    (bottom + (top - bottom) * (y / height)) * 0.95;
  const liquids = segments.filter((g) => g.kind === "liquid");
  const solids = segments
    .filter((g) => g.kind !== "liquid")
    .map((g, i) => ({
      key: `${g.kind}-${i}`,
      ice: g.kind === "ice",
      geometry:
        g.kind === "ice"
          ? cupIceGeometry(g.y0, g.y1, radiusAt)
          : g.item
            ? cupToppingGeometry(g.item, g.y0, g.y1, radiusAt)
            : liquidGeometry([g], radiusAt),
    }));
  if (!liquids.length) return solids;
  const geometry = liquidGeometry(liquids, radiusAt);
  const contents = [{ key: "nuoc", ice: false, geometry }, ...solids];
  const last = segments[segments.length - 1];
  if (hasIce && last.kind === "liquid") {
    const from = Math.max(last.y0, last.y1 - FLOAT_DEEP);
    contents.push({
      key: "da-noi",
      ice: true,
      geometry: cupIceGeometry(from, last.y1 + FLOAT_OVER, radiusAt),
    });
  }
  return contents;
}

export function Cup3D({
  cup,
  x,
  y = COUNTER_Y,
  z = CUP_STAND_Z,
  glow,
}: Cup3DProps) {
  const height = cupHeight(cup.size);
  const { bottom, top } = CUP_RADII[cup.size];

  const { layers, contents } = useMemo(() => {
    const computed = cupLayers(cup);
    return {
      layers: computed,
      contents: cupContents(
        cupMeshLayers(computed, cup.size),
        cup.size,
        computed.iceMl > 0
      ),
    };
  }, [cup]);
  useEffect(
    () => () => contents.forEach((c) => c.geometry.dispose()),
    [contents]
  );

  return (
    <group position={[x, y, z]}>
      <Shadows spots={CUP_SHADOW[cup.size]} />
      {glow ? (
        <>
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[top * 1.35, 0.016, 8, 32]} />
            <meshBasicMaterial color={GAME.mango} />
          </mesh>
          <mesh position={[0, height, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[top * 1.12, 0.012, 8, 32]} />
            <meshBasicMaterial color={GAME.mango} />
          </mesh>
        </>
      ) : null}
      {contents.map(({ key, geometry, ice }) => (
        <mesh key={key} geometry={geometry}>
          <meshStandardMaterial
            vertexColors
            {...WET_LOOK}
            transparent={ice}
            opacity={ice ? 0.82 : 1}
          />
        </mesh>
      ))}

      <mesh geometry={CUP_SHELL[cup.size]}>
        <meshStandardMaterial {...CLEAR_LOOK} />
      </mesh>

      {layers.sealed && (
        <mesh position={[0, height + 0.002, 0]}>
          <cylinderGeometry args={[top * 1.01, top * 1.01, 0.004, 16]} />
          <meshStandardMaterial
            color="#FDF8F0"
            transparent
            opacity={0.75}
            roughness={0.2}
          />
        </mesh>
      )}

      {layers.lid === "bang" && (
        <mesh position={[0, height + 0.012, 0]}>
          <cylinderGeometry args={[top * 1.03, top * 1.05, 0.02, 16]} />
          <meshStandardMaterial color="#F5F2EC" roughness={0.3} />
        </mesh>
      )}
      {layers.lid === "cheese" && (
        <group position={[0, height, 0]}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[top * 1.03, top * 1.05, 0.024, 16]} />
            <meshStandardMaterial
              color="#F8F5EE"
              transparent
              opacity={0.85}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.032, 0]}>
            <cylinderGeometry args={[top * 0.78, top * 1.0, 0.02, 16]} />
            <meshStandardMaterial
              color="#F8F5EE"
              transparent
              opacity={0.85}
              roughness={0.25}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
