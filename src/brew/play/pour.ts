// Người chơi đong trà thế nào cho ly đang chọn: múc theo ml bằng ca, hay rót theo Vạch ly; và bước tay đang chờ.
// TS thuần để test được; cử chỉ nằm ở Counter3D, HandPitcher, LinePour.
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Amount, Size } from "../../recipes/types";
import { amountMl } from "../art/cupLayers";
import {
  CUP_FULL_MARK,
  type Cup,
  type Difficulty,
  type GameAction,
  type GameState,
} from "../engine/types";
import { reduce } from "../engine/game";
import { selectedCup } from "./zones/logic";

/** Tốc độ trà dâng (ml mỗi giây). */
export const FILL_RATE: Record<Difficulty, number> = {
  de: 100,
  vua: 150,
  kho: 170,
};

export const PITCHER_GAUGE_MAX = 700; // ml ở miệng ca; cao hơn mọi lượng trong Công thức để còn múc quá được

export type TeaPlan = {
  mode: "line" | "ml";
  into: "cup" | "pitcher";
  mix: boolean; // vào ca chung để trộn, không đổ thẳng ca riêng vào ly
  target?: Amount;
};

function openSteps(s: GameState) {
  const cup = selectedCup(s);
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  if (!cup || !order) return undefined;
  return {
    cup,
    steps: order.steps.filter((_, i) => !cup.matched?.includes(i)),
  };
}

export function teaPlan(s: GameState, item: IngredientId): TeaPlan | undefined {
  const o = openSteps(s);
  if (!o || o.cup.sealed) return undefined;
  const { cup, steps } = o;
  const own = steps.findIndex((t) => t.kind === "pour" && t.item === item);
  // Trà sai vẫn đong được, cùng kiểu với bước trà đang chờ (không lộ là sai cho tới khi đổ).
  const ref =
    steps[own] ??
    steps.find(
      (t) => t.kind === "pour" && t.item && INGREDIENTS[t.item].kind === "tea"
    );
  const target =
    own >= 0 && steps[own].amount ? { target: steps[own].amount } : {};
  if (ref?.amount && !("n" in ref.amount))
    return { mode: "line", into: "cup", mix: false, ...target };

  const into = ref ? (ref.into ?? "cup") : "pitcher";
  const rest = own < 0 ? [] : steps.slice(own + 1);
  const end = rest.findIndex((t) => t.kind === "transfer");
  const stirred = rest
    .slice(0, end < 0 ? undefined : end)
    .some((t) => t.kind === "stir" && t.into === "pitcher");
  return {
    mode: "ml",
    into,
    mix: into === "pitcher" && (cup.pitcher.length > 0 || stirred),
    ...target,
  };
}

/** Thả ca riêng xuống ly hoặc ca chung thì làm gì (rỗng = không đổ, ca nằm chờ). */
export function dropTea(
  s: GameState,
  item: IngredientId,
  ml: number,
  over: "cup" | "pitcher" | undefined
): GameAction[] {
  const plan = teaPlan(s, item);
  const n = Math.round(ml / 10) * 10;
  if (plan?.mode !== "ml" || n <= 0 || !over) return [];
  if (over === "pitcher" && !plan.mix) return [];
  const pour: GameAction = {
    type: "pour",
    item,
    amount: { n, unit: "ml" },
    into: plan.into,
    ...(plan.into === "pitcher" && !plan.mix ? { direct: true } : {}),
  };
  if (!plan.mix || over === "pitcher") return [pour];
  // Trà trộn thả lên ly: chỉ đổ luôn ca chung khi không còn gì phải làm trong ca.
  const next = openSteps(reduce(s, pour))?.steps[0];
  return next?.kind === "transfer" ? [pour, { type: "transfer" }] : [pour];
}

export function targetValue(
  a: Amount | undefined,
  size: Size
): number | undefined {
  if (!a) return undefined;
  if ("n" in a) return a.n;
  return "mark" in a ? a.mark : CUP_FULL_MARK[size];
}

/** Vạch đích hiện cho người chơi: Khó chỉ có vạch chia. */
export const shownTarget = (
  s: GameState,
  a: Amount | undefined,
  size: Size
): number | undefined =>
  s.config.inputMode === "free" ? undefined : targetValue(a, size);

/** Bước khuấy/dầm/lắc đang chờ (hiện bong bóng). */
export function pendingAction(
  s: GameState
): { kind: "stir" | "muddle" | "shake"; into?: "cup" | "pitcher" } | undefined {
  const next = openSteps(s)?.steps[0];
  if (next?.kind === "stir") return { kind: "stir", into: next.into ?? "cup" };
  if (next?.kind === "muddle" || next?.kind === "shake")
    return { kind: next.kind };
  return undefined;
}

/** Mực nước (ml) đã có trong ly trước khi rót theo vạch; luôn chừa ít nhất 50 ml tới đích để còn rót. */
export function lineStart(cup: Cup, target?: Amount): number {
  const full = CUP_FULL_MARK[cup.size];
  let level = 0;
  let jug = 0;
  for (const p of cup.done) {
    const ml = p.amount ? amountMl(p.amount, full) : 0;
    if (p.kind === "topping") level += ml;
    else if (p.kind === "transfer") {
      level += jug;
      jug = 0;
    } else if (p.kind === "pour") {
      if (p.into === "pitcher" && !p.direct) jug += ml;
      else if (p.amount && !("n" in p.amount)) level = Math.max(level, ml);
      else level += ml;
    }
  }
  const cap = (targetValue(target, cup.size) ?? full) - 50;
  return Math.max(0, Math.min(level, cap));
}
