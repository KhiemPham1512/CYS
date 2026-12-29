import { useMemo } from "react";
import { cupLayers } from "../art/cupLayers";
import type { Cup } from "../engine/types";
import { GAME } from "../play/gameTheme";
import { COUNTER_Y, CUP_STAND_Z, cupHeight, cupMeshLayers } from "./bench";
import { CLEAR_LOOK, cupShell } from "./look";
import { Shadows } from "./Room3D";

export type Cup3DProps = {
  cup: Cup;
  x: number;
  y?: number;
  z?: number;
  glow?: boolean; // đang cầm ca: ly là chỗ đổ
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

export function Cup3D({
  cup,
  x,
  y = COUNTER_Y,
  z = CUP_STAND_Z,
  glow,
}: Cup3DProps) {
  const height = cupHeight(cup.size);
  const { bottom, top } = CUP_RADII[cup.size];

  const { layers, segments } = useMemo(() => {
    const computed = cupLayers(cup);
    return {
      layers: computed,
      segments: cupMeshLayers(computed, cup.size),
    };
  }, [cup]);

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
      {/* Các lớp nguyên liệu từ đáy lên theo tỉ lệ ml/fullMl */}
      {segments.map((seg, idx) => {
        const segH = seg.y1 - seg.y0;
        const r0 = (bottom + (top - bottom) * (seg.y0 / height)) * 0.94;
        const r1 = (bottom + (top - bottom) * (seg.y1 / height)) * 0.94;
        const midY = (seg.y0 + seg.y1) / 2;
        const isIce = seg.kind === "ice";

        return (
          <mesh key={idx} position={[0, midY, 0]}>
            <cylinderGeometry args={[r1, r0, segH, 16]} />
            <meshStandardMaterial
              color={seg.color}
              roughness={isIce ? 0.2 : 0.6}
              transparent={isIce}
              opacity={isIce ? 0.72 : 1}
            />
          </mesh>
        );
      })}

      <mesh geometry={CUP_SHELL[cup.size]}>
        <meshStandardMaterial {...CLEAR_LOOK} />
      </mesh>

      {/* Màng ép miệng ly */}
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

      {/* Nắp bằng hoặc nắp cheese trên miệng ly */}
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
