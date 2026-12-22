// Tải Công thức từ Supabase (dùng chung mọi Chi nhánh, RLS ở migration 20261222100000_recipes.sql) và
// đọc/ghi vị trí 9 khay topping của Chi nhánh. Dữ liệu DB qua parse.ts (ranh giới tin cậy): món hỏng bị bỏ qua.
import { supabase } from "../lib/supabase";
import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  isIngredientId,
  type IngredientId,
} from "./ingredients";
import { parseRecipe, parseToppingDose } from "./parse";
import type { Recipe, ToppingDose } from "./types";

export async function loadRecipes(): Promise<{
  recipes: Recipe[];
  toppingDoses: ToppingDose[];
}> {
  const [r, t] = await Promise.all([
    supabase
      .from("recipes")
      .select(
        "id, name, group_name, sort, sizes, sugars, ices, addons, steps, notes"
      )
      .eq("hidden", false)
      // sort đánh số cả sổ theo thực đơn: nhóm hiện theo món đầu tiên của nhóm (groupRecipes giữ thứ tự)
      .order("sort"),
    supabase
      .from("recipe_toppings")
      .select("item, amount, coat, grams")
      .order("sort"),
  ]);
  if (r.error || t.error) {
    throw new Error("Không tải được Công thức. Kiểm tra mạng rồi thử lại.");
  }

  const recipes: Recipe[] = [];
  for (const row of r.data ?? []) {
    const { recipe, errors } = parseRecipe(row);
    if (recipe && !errors.length) recipes.push(recipe);
    else console.warn("Bỏ qua Công thức hỏng", row.id, errors);
  }
  const toppingDoses: ToppingDose[] = [];
  for (const row of t.data ?? []) {
    const { dose, errors } = parseToppingDose(row);
    if (dose && !errors.length) toppingDoses.push(dose);
    else console.warn("Bỏ qua liều topping hỏng", row.item, errors);
  }
  return { recipes, toppingDoses };
}

/** 9 id khác nhau, mỗi id là topping nằm ở khay (trùng cách đếm với DEFAULT_TOPPING_LAYOUT). */
function isToppingLayout(x: unknown): x is IngredientId[] {
  return (
    Array.isArray(x) &&
    x.length === DEFAULT_TOPPING_LAYOUT.length &&
    new Set(x).size === x.length &&
    x.every(
      (id) =>
        isIngredientId(id) &&
        INGREDIENTS[id].station === "khay_topping" &&
        INGREDIENTS[id].kind === "topping"
    )
  );
}

export async function loadToppingLayout(
  branchId: string
): Promise<IngredientId[]> {
  const { data, error } = await supabase
    .from("branch_settings")
    .select("topping_layout")
    .eq("branch_id", branchId)
    .maybeSingle();
  if (error) {
    throw new Error("Không tải được vị trí khay. Kiểm tra mạng rồi thử lại.");
  }
  const layout = data?.topping_layout;
  return isToppingLayout(layout) ? layout : [...DEFAULT_TOPPING_LAYOUT];
}

export async function saveToppingLayout(
  branchId: string,
  layout: IngredientId[]
): Promise<void> {
  if (!isToppingLayout(layout)) throw new Error("Vị trí khay không hợp lệ.");
  const { error } = await supabase.rpc("set_topping_layout", {
    p_branch: branchId,
    p_layout: layout,
  });
  if (!error) return;
  throw new Error(
    error.code === "42501"
      ? "Bạn không có quyền sửa vị trí khay của quán này."
      : "Không lưu được vị trí khay. Kiểm tra mạng rồi thử lại."
  );
}
