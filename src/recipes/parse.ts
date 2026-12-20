// Kiểm dữ liệu Công thức đọc từ DB (ranh giới tin cậy). Bản giữ chỗ (chưa kiểm gì);
// phiên G4 thay phần thân + test: trả lỗi thay vì ném, món hỏng thì `recipe` bỏ trống.
import type { Recipe, ToppingDose } from "./types";

/** `row`: một dòng bảng recipes (id, name, group_name, sort, sizes, sugars, ices, addons, steps, notes). */
export function parseRecipe(row: unknown): {
  recipe?: Recipe;
  errors: string[];
} {
  const r = row as Record<string, unknown>;
  return {
    recipe: {
      id: String(r.id),
      name: String(r.name),
      group: String(r.group_name),
      sort: Number(r.sort),
      sizes: r.sizes as Recipe["sizes"],
      sugars: r.sugars as Recipe["sugars"],
      ices: r.ices as Recipe["ices"],
      addons: Boolean(r.addons),
      steps: r.steps as Recipe["steps"],
      notes: (r.notes as string[]) ?? [],
    },
    errors: [],
  };
}

/** `row`: một dòng bảng recipe_toppings (item, amount, coat). */
export function parseToppingDose(row: unknown): {
  dose?: ToppingDose;
  errors: string[];
} {
  const r = row as Record<string, unknown>;
  return {
    dose: {
      item: r.item as ToppingDose["item"],
      amount: r.amount as ToppingDose["amount"],
      coat: Boolean(r.coat),
    },
    errors: [],
  };
}
