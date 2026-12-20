// Tải Công thức từ Supabase và đọc/ghi vị trí khay topping của Chi nhánh.
// Bản giữ chỗ; phiên G1 thay phần thân (bảng, RLS, kiểm dữ liệu bằng parse.ts), giữ nguyên chữ ký.
import { DEFAULT_TOPPING_LAYOUT, type IngredientId } from "./ingredients";
import type { Recipe, ToppingDose } from "./types";

export async function loadRecipes(): Promise<{
  recipes: Recipe[];
  toppingDoses: ToppingDose[];
}> {
  return { recipes: [], toppingDoses: [] };
}

export async function loadToppingLayout(
  _branchId: string
): Promise<IngredientId[]> {
  return DEFAULT_TOPPING_LAYOUT;
}

export async function saveToppingLayout(
  _branchId: string,
  _layout: IngredientId[]
): Promise<void> {}
