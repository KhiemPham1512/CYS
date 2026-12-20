// Tính bước cụ thể cho một đơn. Bản giữ chỗ (chưa xử lý điều kiện, topping gọi thêm);
// phiên G4 thay phần thân + test, giữ nguyên chữ ký.
import type { DrinkOptions, Recipe, ResolvedStep, ToppingDose } from "./types";

export function resolveRecipe(
  recipe: Recipe,
  _options: DrinkOptions,
  _doses: ToppingDose[]
): ResolvedStep[] {
  return recipe.steps.map((s) => ({
    kind: s.kind,
    item: s.item,
    amount: s.amount && !("cases" in s.amount) ? s.amount : undefined,
    into: s.into,
    coat: s.coat,
    lid: s.lid,
    note: s.note,
  }));
}

/** Lựa chọn hợp lệ của một món (size, độ đường, mức đá). */
export function allowedOptions(recipe: Recipe) {
  return { sizes: recipe.sizes, sugars: recipe.sugars, ices: recipe.ices };
}

/** Câu tiếng Việt cho một bước, vd. "Múc 2 vá Hạt é". */
export function describeStep(step: ResolvedStep): string {
  return step.item ? `${step.kind} ${step.item}` : step.kind;
}

/** Câu ngắn cho đơn, vd. "Size L · 50% đường · Ít đá · + Hạt é". */
export function describeOptions(o: DrinkOptions): string {
  return `Size ${o.size} · ${o.sugar}% đường · ${o.ice}`;
}
