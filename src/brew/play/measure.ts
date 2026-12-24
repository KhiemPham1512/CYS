import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Difficulty, GameAction, GameState } from "../engine/types";
import { openSteps, pitcherNeedsMix, pourDropActions } from "./pour";
import { planFor } from "./zones/logic";

export type CupCc = 50 | 100 | 500;

export const MEASURE_CUPS: readonly CupCc[] = [50, 100, 500];

export const MEASURE_STEP: Record<CupCc, number> = { 50: 5, 100: 10, 500: 50 };

export const MEASURE_SECONDS: Record<Difficulty, number> = {
  de: 5,
  vua: 3.5,
  kho: 3,
};

export type MeasureUnit = "cc" | "ml";

export type Bottle = { unit: MeasureUnit; cup?: CupCc; target?: number };

export type MeasuredCup = {
  item: IngredientId;
  amount: { n: number; unit: MeasureUnit };
};

export function cupFor(n: number): CupCc {
  if (n <= 50) return 50;
  if (n <= 100) return 100;
  return 500;
}

export function isLiquid(item: IngredientId): boolean {
  const kind = INGREDIENTS[item].kind;
  return (
    kind === "sauce" ||
    kind === "milk" ||
    kind === "coffee" ||
    kind === "juice" ||
    kind === "water"
  );
}

export function bottleFor(
  state: GameState,
  item: IngredientId
): Bottle | undefined {
  if (!isLiquid(item)) return undefined;
  const wholeCup = item === "sua_tuoi" || item === "ca_phe";
  const plan = planFor(state, item);
  if (plan.target) {
    if (!("n" in plan.target)) return undefined;
    const { n, unit } = plan.target;
    if (item === "nuoc_loc")
      return unit === "cc" ? { unit, cup: cupFor(n), target: n } : undefined;
    if (unit === "cc" || unit === "ml")
      return {
        unit,
        cup: wholeCup && unit === "ml" ? 500 : cupFor(n),
        target: n,
      };
    return undefined;
  }
  if (item === "nuoc_loc") return undefined;
  return { unit: wholeCup ? "ml" : "cc" };
}

export function measureRefusal(
  state: GameState,
  item: IngredientId,
  size: CupCc,
  filled: Partial<Record<CupCc, unknown>>
): string | undefined {
  const { name } = INGREDIENTS[item];
  const bottle = bottleFor(state, item);
  if (!bottle) return `${name} không đong bằng cúp`;
  if (filled[size] !== undefined) return `Cúp ${size} đang đầy, đổ ra đã`;
  if (bottle.cup !== undefined && bottle.cup !== size)
    return `${name} đong bằng cúp ${bottle.cup}`;
  return undefined;
}

export function measuredAmount(level: number, size: CupCc): number {
  const clamped = Math.max(0, Math.min(size, level));
  const step = size === 500 ? 5 : 1;
  return Math.round(clamped / step) * step;
}

export function dropCup(
  state: GameState,
  measured: MeasuredCup,
  over: "cup" | "pitcher" | undefined
): GameAction[] {
  if (!over || measured.amount.n <= 0) return [];
  const o = openSteps(state);
  if (!o || o.cup.sealed) return [];
  const own = o.steps.findIndex(
    (t) => t.kind === "pour" && t.item === measured.item
  );
  if (own < 0)
    return [
      {
        type: "pour",
        item: measured.item,
        amount: measured.amount,
        into: over,
      },
    ];
  const into = o.steps[own].into ?? "cup";
  if (into === "cup" && over === "pitcher") return [];
  const mix = into === "pitcher" && pitcherNeedsMix(o.cup, o.steps, own);
  return pourDropActions(
    state,
    measured.item,
    measured.amount,
    into,
    mix,
    over
  );
}
