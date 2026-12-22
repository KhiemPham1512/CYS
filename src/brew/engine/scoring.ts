// So thao tác của người chơi với bước Công thức (TS thuần).
import type { Amount, ResolvedStep, Size } from "../../recipes/types";
import { STARS } from "./config";
import {
  CUP_FULL_MARK,
  type Difficulty,
  type PerformedStep,
  type ShiftResult,
} from "./types";

export type AmountVerdict = "ok" | "off" | "wrong";

const EPS = 1e-9;

/** Vạch ly của lượng kiểu vạch/đầy ly (đầy ly = vạch đầy của size). */
function level(a: Exclude<Amount, { n: number }>, size: Size): number {
  return "full" in a ? CUP_FULL_MARK[size] : a.mark;
}

/** Lệch ≤ tolerance: ok; ≤ 2×tolerance: off (trừ bớt); hơn, hoặc khác loại/đơn vị: wrong. */
export function compareAmount(
  expected: Amount | undefined,
  actual: Amount | undefined,
  tolerance: number,
  size: Size
): AmountVerdict {
  if (!expected) return "ok";
  if (!actual) return "wrong";
  let e: number;
  let a: number;
  if ("n" in expected) {
    if (!("n" in actual) || actual.unit !== expected.unit) return "wrong";
    e = expected.n;
    a = actual.n;
  } else {
    if ("n" in actual) return "wrong";
    e = level(expected, size);
    a = level(actual, size);
  }
  if (e <= 0) return a === e ? "ok" : "wrong";
  const off = Math.abs(a - e) / e;
  if (off <= tolerance + EPS) return "ok";
  return off <= 2 * tolerance + EPS ? "off" : "wrong";
}

/** Thao tác có phải là bước này không (không xét lượng). Bước không ghi nguyên liệu (vd. đá) nhận mọi thứ. */
export function stepMatches(e: ResolvedStep, p: PerformedStep): boolean {
  return (
    e.kind === p.kind &&
    (e.item === undefined || e.item === p.item) &&
    (e.lid === undefined || e.lid === p.lid) &&
    (e.into ?? "cup") === (p.into ?? "cup")
  );
}

/** Bước thao tác tay (khuấy/dầm/lắc) có thể bị bỏ qua khi sang bước sau. */
export function isActionStep(kind: ResolvedStep["kind"]): boolean {
  return kind === "stir" || kind === "muddle" || kind === "shake";
}

export function starsFor(
  difficulty: Difficulty,
  score: number
): ShiftResult["stars"] {
  return STARS[difficulty].filter((t) => score >= t)
    .length as ShiftResult["stars"];
}
