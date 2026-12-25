import {
  INGREDIENTS,
  type IngredientId,
  type StationId,
} from "../../../recipes/ingredients";
import { num, unitText } from "../../../recipes/resolve";
import type { Amount, Unit } from "../../../recipes/types";
import {
  type DoorId,
  type GameAction,
  type GameState,
} from "../../engine/types";

export type PlanUnit = Unit | "mark"; // "mark" gồm cả đầy ly
export type PlanKind = "topping" | "pour" | "ice" | "add";
export type Into = "cup" | "pitcher";

/** Thao tác sắp làm với một nguyên liệu: lấy từ bước chưa làm của ly đang chọn, không có thì mặc định. */
export type Plan = {
  kind: PlanKind;
  unit: PlanUnit;
  into: Into;
  target?: Amount; // lượng Công thức đòi (Dễ: có trong nút số; Vừa: vạch đích)
};

const PLAN_KINDS: readonly string[] = ["topping", "pour", "ice", "add"];

const EXTRA_UNIT: Partial<Record<IngredientId, Unit>> = {
  lat_chanh: "lat",
  kem_vani: "vien",
  kem_cheese: "g",
  dao_mieng: "mieng",
  pudding_suong_sao: "cai",
};

export const DISCRETE: readonly PlanUnit[] = [
  "va",
  "mieng",
  "lat",
  "vien",
  "tam",
  "cai",
];

export const isScoop = (item: IngredientId): boolean =>
  (INGREDIENTS[item].kind === "topping" && item !== "khoai_mon") ||
  item === "lat_chanh";

const scoopUnit = (plan: Plan): Unit =>
  DISCRETE.includes(plan.unit) ? (plan.unit as Unit) : "va";

export function partAction(
  s: GameState,
  item: IngredientId,
  n: number
): GameAction {
  const plan = planFor(s, item);
  const type = plan.kind === "add" ? "add" : "topping";
  return { type, item, amount: { n, unit: scoopUnit(plan) }, part: true };
}

export function scoopAction(
  s: GameState,
  item: IngredientId,
  half = false
): GameAction {
  const whole = scoopUnit(planFor(s, item)) !== "va";
  return partAction(s, item, half && !whole ? 0.5 : 1);
}

export const scoopUnitText = (s: GameState, item: IngredientId): string =>
  unitText(scoopUnit(planFor(s, item)));

export function scoopText(s: GameState, item: IngredientId): string {
  const plan = planFor(s, item);
  const unit = scoopUnit(plan);
  const part = selectedCup(s)?.part;
  const cur =
    part?.item === item && part.amount && "n" in part.amount
      ? part.amount.n
      : 0;
  const target =
    s.config.inputMode !== "free" &&
    plan.target &&
    "n" in plan.target &&
    plan.target.unit === unit
      ? plan.target.n
      : undefined;
  return target !== undefined
    ? `${num(cur)} / ${num(target)} ${unitText(unit)}`
    : `${num(cur)} ${unitText(unit)}`;
}

function defaultPlan(item: IngredientId, into: Into): Plan {
  const kind = INGREDIENTS[item].kind;
  if (kind === "ice") return { kind: "ice", unit: "mark", into: "cup" };
  if (kind === "topping")
    return { kind: "topping", unit: EXTRA_UNIT[item] ?? "va", into: "cup" };
  if (kind === "extra" || kind === "tool")
    return { kind: "add", unit: EXTRA_UNIT[item] ?? "tam", into: "cup" };
  const unit: PlanUnit =
    into === "pitcher"
      ? "ml"
      : kind === "tea" || kind === "water"
        ? "mark"
        : "cc";
  return { kind: "pour", unit, into };
}

const unitOf = (a: Amount): PlanUnit => ("n" in a ? a.unit : "mark");

export function selectedCup(s: GameState) {
  return s.cups.find((k) => k.id === s.selectedCupId);
}

/** `into` bỏ trống = theo bước của Công thức (mặc định ly). */
export function planFor(s: GameState, item: IngredientId, into?: Into): Plan {
  const cup = selectedCup(s);
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  const matched = cup?.matched ?? [];
  const step = order?.steps.find(
    (st, i) =>
      !matched.includes(i) &&
      PLAN_KINDS.includes(st.kind) &&
      (st.item === item || (item === "da" && st.kind === "ice")) &&
      (into === undefined || (st.into ?? "cup") === into)
  );
  const base = defaultPlan(item, into ?? "cup");
  if (!step) return base;
  const plan: Plan = {
    kind: step.kind as PlanKind,
    unit: step.amount ? unitOf(step.amount) : base.unit,
    into: step.into ?? "cup",
  };
  if (step.amount) plan.target = step.amount;
  return plan;
}

export function amountLabel(a: Amount): string {
  if ("n" in a) return `${num(a.n)} ${unitText(a.unit)}`;
  if ("mark" in a) return `Vạch ${a.mark}`;
  return "Đầy ly";
}

/** Những gì đang trong ca trà của ly đang chọn. */
export function pitcherText(s: GameState): string {
  const cup = selectedCup(s);
  if (!cup || cup.pitcher.length === 0) return "Ca trà trống";
  return cup.pitcher
    .filter((x) => x.item)
    .map(
      (x) =>
        `${INGREDIENTS[x.item!].name}${x.amount ? ` ${amountLabel(x.amount)}` : ""}`
    )
    .join(", ");
}

export function itemsAt(station: StationId): IngredientId[] {
  return (Object.keys(INGREDIENTS) as IngredientId[]).filter(
    (id) => INGREDIENTS[id].station === station
  );
}

/** Dụng cụ (tấm lót, hộp riêng) chạm là cho vào, không hỏi lượng. */
export function quickAdd(
  s: GameState,
  item: IngredientId
): GameAction | undefined {
  if (INGREDIENTS[item].kind !== "tool") return undefined;
  const t = planFor(s, item).target;
  return {
    type: "add",
    item,
    amount: t && "n" in t ? t : { n: 1, unit: "tam" },
  };
}

/** Cửa của từng trạm khi phải tự đóng mở (khớp luật cửa của lõi). */
export const STATION_DOORS: Partial<Record<StationId, DoorId>> = {
  tu_lanh: "cua_tu_lanh",
  tu_dong: "cua_tu_dong",
  ngan_sot: "cua_ngan_sot",
  thung_da: "cua_tu_da",
};
