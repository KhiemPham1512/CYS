import { useEffect, useMemo } from "react";
import { cupLayers } from "../art/cupLayers";
import type { Cup } from "../engine/types";
import { GAME } from "../play/gameTheme";
import { CUP_SIZE, cupMeshLayers } from "./bench";
import type { CupPlace } from "./cupPlace";
import { cupModel } from "./cupShape";
import { WET_LOOK } from "./look";
import { Model3D } from "./Model3D";
import { cupContents } from "./pieces";
import { Shadows } from "./Room3D";

export type Cup3DProps = { cup: Cup; at: CupPlace; glow?: boolean };

const cupShadow = (r: number) => [
  { x: 0, y: 0.005, z: r * 0.12, w: r * 3.2, d: r * 3, round: true },
];
const CUP_SHADOW = {
  M: cupShadow(CUP_SIZE.M.bottom),
  L: cupShadow(CUP_SIZE.L.bottom),
};

export function Cup3D({ cup, at, glow }: Cup3DProps) {
  const { height, top } = CUP_SIZE[cup.size];

  const { layers, contents } = useMemo(() => {
    const computed = cupLayers(cup);
    return {
      layers: computed,
      contents: cupContents(
        cupMeshLayers(computed, cup.size),
        CUP_SIZE[cup.size],
        computed.iceMl > 0
      ),
    };
  }, [cup]);
  useEffect(
    () => () => contents.forEach((c) => c.geometry.dispose()),
    [contents]
  );

  return (
    <group position={[at.x, at.y, at.z]} scale={at.scale}>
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

      <Model3D of={cupModel(cup.size)} />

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
