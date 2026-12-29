import { INGREDIENTS } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { PerformedStep } from "../engine/types";
import { MeasureCup3D } from "./MeasureCup3D";
import type { PickTarget } from "./pick";
import { pitcherFill } from "./tea";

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
  const size = inCup
    ? { r: p.r * 1.15, h: p.h * 0.85, fill: Math.min(1, fill * 2) }
    : { r: p.r, h: p.h, fill };
  return (
    <group position={[p.x, p.y, p.z]} userData={{ pick: PITCHER_TARGET }}>
      <MeasureCup3D {...size} color={item && INGREDIENT_COLOR[item]} />
      <mesh position={[0, 0.16, 0]} visible={false}>
        <boxGeometry args={[0.22, 0.32, 0.26]} />
      </mesh>
    </group>
  );
}
