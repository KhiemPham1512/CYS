// Ca trà chung (chỗ trộn sốt với trà): cùng một ca, vẽ ở quầy tủ trà và ở ngăn trên Bàn đá.
import * as THREE from "three";
import { INGREDIENTS } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { PerformedStep } from "../engine/types";
import { MeasureCup3D } from "./MeasureCup3D";
import type { PickTarget } from "./pick";
import { pitcherFill } from "./tea";

const MARK = "#5E5674";
const PITCHER_TARGET: PickTarget = { kind: "pitcher" };

export type PitcherSpot = {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
};

export function Pitcher3D({
  p,
  steps,
}: {
  p: PitcherSpot;
  steps: readonly PerformedStep[];
}) {
  const { fill, item } = pitcherFill(steps);
  const liquidH = p.h * 0.95 * fill;
  const kinds = steps.map((st) => st.item && INGREDIENTS[st.item].kind);
  const inCup =
    item !== undefined &&
    !kinds.includes("tea") &&
    steps.some(
      (st, i) =>
        (kinds[i] === "milk" || kinds[i] === "coffee") &&
        st.amount !== undefined &&
        "n" in st.amount &&
        st.amount.unit === "ml"
    );
  if (inCup)
    return (
      <group position={[p.x, p.y, p.z]} userData={{ pick: PITCHER_TARGET }}>
        <MeasureCup3D
          r={p.r * 1.15}
          h={p.h * 0.85}
          fill={Math.min(1, fill * 2)}
          color={INGREDIENT_COLOR[item]}
        />
        <mesh position={[0, 0.16, 0]} visible={false}>
          <boxGeometry args={[0.22, 0.32, 0.26]} />
        </mesh>
      </group>
    );
  return (
    <group position={[p.x, p.y, p.z]} userData={{ pick: PITCHER_TARGET }}>
      {item && liquidH > 0.002 ? (
        <mesh position={[0, liquidH / 2 + 0.004, 0]}>
          <cylinderGeometry args={[p.r * 0.9, p.r * 0.86, liquidH, 16]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR[item]}
            roughness={0.4}
          />
        </mesh>
      ) : null}
      <mesh position={[0, p.h / 2, 0]}>
        <cylinderGeometry args={[p.r, p.r * 0.92, p.h, 16, 1, true]} />
        <meshStandardMaterial
          color="#FFFFFF"
          transparent
          opacity={0.4}
          roughness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Vạch 500 ml */}
      <mesh position={[0, p.h * 0.5, 0]}>
        <cylinderGeometry args={[p.r * 0.97, p.r * 0.97, 0.005, 16, 1, true]} />
        <meshStandardMaterial color={MARK} />
      </mesh>
      <mesh position={[p.r + 0.022, p.h * 0.55, 0]}>
        <boxGeometry args={[0.02, p.h * 0.6, 0.025]} />
        <meshStandardMaterial color="#F2F2F2" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.16, 0]} visible={false}>
        <boxGeometry args={[0.22, 0.32, 0.26]} />
      </mesh>
    </group>
  );
}
