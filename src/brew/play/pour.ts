// Người chơi đong trà thế nào cho ly đang chọn: múc theo ml bằng ca, hay rót theo Vạch ly; và bước tay đang chờ.
// TS thuần để test được; cử chỉ nằm ở Counter3D, HandPitcher, LinePour.
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Amount, ResolvedStep, Size } from "../../recipes/types";
import { amountMl } from "../art/cupLayers";
import {
  CUP_FULL_MARK,
  type Cup,
  type Difficulty,
  type GameAction,
  type GameState,
  type PerformedStep,
} from "../engine/types";
import { reduce, settle } from "../engine/game";
import { stepMatches } from "../engine/scoring";
import { selectedCup } from "./zones/logic";

/** Tốc độ trà dâng (ml mỗi giây). */
export const FILL_RATE: Record<Difficulty, number> = {
  de: 100,
  vua: 150,
  kho: 170,
};

/** Tốc độ đá dâng (ml vạch ly mỗi giây). */
export const ICE_RATE: Record<Difficulty, number> = {
  de: 160,
  vua: 200,
  kho: 240,
};

export const PITCHER_GAUGE_MAX = 700; // ml ở miệng ca; cao hơn mọi lượng trong Công thức để còn múc quá được

export type TeaPlan = {
  mode: "line" | "ml";
  into: "cup" | "pitcher";
  mix: boolean; // vào ca chung để trộn, không đổ thẳng ca riêng vào ly
  target?: Amount;
};

export function openSteps(s: GameState) {
  const cup = selectedCup(s);
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  if (!cup || !order) return undefined;
  return {
    cup,
    steps: order.steps.filter((_, i) => !cup.matched?.includes(i)),
  };
}

export function pitcherNeedsMix(
  cup: Cup,
  steps: ResolvedStep[],
  stepIndex: number
): boolean {
  if (cup.pitcher.length > 0) return true;
  if (stepIndex < 0) return false;
  const rest = steps.slice(stepIndex + 1);
  const end = rest.findIndex((t) => t.kind === "transfer");
  return rest
    .slice(0, end < 0 ? undefined : end)
    .some((t) => t.kind === "stir" && t.into === "pitcher");
}

export function pourDropActions(
  s: GameState,
  item: IngredientId,
  amount: Amount,
  into: "cup" | "pitcher",
  mix: boolean,
  over: "cup" | "pitcher"
): GameAction[] {
  const direct = into === "pitcher" && !mix && over === "cup";
  const pour: GameAction = {
    type: "pour",
    item,
    amount,
    into,
    ...(direct ? { direct: true } : {}),
  };
  if (!mix || over === "pitcher") return [pour];
  const next = openSteps(reduce(s, pour))?.steps[0];
  return next?.kind === "transfer" ? [pour, { type: "transfer" }] : [pour];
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
  return {
    mode: "ml",
    into,
    mix: into === "pitcher" && pitcherNeedsMix(cup, steps, own),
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
  return pourDropActions(s, item, { n, unit: "ml" }, plan.into, plan.mix, over);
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

function partReady(s: GameState, cup: Cup): boolean {
  const part = cup.part;
  if (!part || s.config.inputMode === "free") return true;
  const order = s.orders.find((o) => o.id === cup.orderId);
  const matched = cup.matched ?? [];
  const step = order?.steps.find(
    (e, i) => !matched.includes(i) && stepMatches(e, part)
  );
  if (!step?.amount) return true;
  const target = targetValue(step.amount, cup.size);
  const actual = targetValue(part.amount, cup.size);
  if (target === undefined || actual === undefined) return false;
  // Chưa đạt ngưỡng tối thiểu của sai số thì chưa hiện gợi ý thao tác kế.
  return actual + 1e-9 >= target * (1 - s.config.tolerance);
}

/** Bước khuấy/dầm/lắc đang chờ (hiện bong bóng). */
export function pendingAction(
  s: GameState
): { kind: "stir" | "muddle" | "shake"; into?: "cup" | "pitcher" } | undefined {
  const cup = selectedCup(s);
  if (cup?.part && !partReady(s, cup)) return undefined;
  const next = openSteps(cup?.part ? settle(s) : s)?.steps[0];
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
  for (const p of [...cup.done, ...(cup.part ? [cup.part] : [])]) {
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

/** Mức đá lúc bắt đầu giữ: ly có đá rồi (kể cả đã chốt) thì dâng tiếp, chưa có thì từ mặt những gì đã nằm trong ly. */
export function iceStart(cup: Cup, target?: Amount): number {
  const mark = (p?: PerformedStep) =>
    p?.kind === "ice" && p.amount && !("n" in p.amount)
      ? targetValue(p.amount, cup.size)
      : undefined;
  return (
    mark(cup.part) ??
    Math.max(lineStart(cup, target), ...cup.done.map((p) => mark(p) ?? 0))
  );
}

/** Đã rơi thêm đủ một nấc 10 ml chưa: nhấn giữ rồi thả ngay thì không tính là cho đá. */
export const iceAdded = (start: number, level: number): boolean =>
  level - start >= 10;

/** Vạch đá Công thức đòi; undefined = chưa có ly nhận đá. */
export function icePlan(s: GameState): { target?: Amount } | undefined {
  const o = openSteps(s);
  if (!o || o.cup.sealed) return undefined;
  const a = o.steps.find((t) => t.kind === "ice")?.amount;
  return a && !("n" in a) ? { target: a } : {};
}

export function iceAmount(level: number, size: Size): Amount {
  const mark = Math.max(0, Math.round(level / 10) * 10);
  return mark >= CUP_FULL_MARK[size] ? { full: true } : { mark };
}
