// Phần thuần của Sổ công thức: chia nhóm + tìm món, lựa chọn mặc định khi mở trang món.
import { normalizeVi } from "../catalog/search";
import type { IngredientId } from "./ingredients";
import type { DrinkOptions, Recipe } from "./types";

export type RecipeGroup = { title: string; data: Recipe[] };

/** Nhóm theo thứ tự xuất hiện trong dữ liệu (API đã xếp), trong nhóm theo `sort`; lọc theo tên món hoặc tên nhóm. */
export function groupRecipes(recipes: Recipe[], query: string): RecipeGroup[] {
  const q = normalizeVi(query);
  const groups = new Map<string, Recipe[]>();
  for (const r of recipes) {
    if (q && !normalizeVi(`${r.name} ${r.group}`).includes(q)) continue;
    const list = groups.get(r.group) ?? [];
    list.push(r);
    groups.set(r.group, list);
  }
  return [...groups].map(([title, data]) => ({
    title,
    data: data.sort((a, b) => a.sort - b.sort),
  }));
}

/** Lựa chọn hay gặp nhất mà món có: size M, 100% đường, đá bình thường; không có thì lấy giá trị đầu. */
export function defaultOptions(recipe: Recipe): DrinkOptions {
  const pick = <T>(list: T[], want: T) =>
    list.includes(want) ? want : list[0];
  return {
    size: pick(recipe.sizes, "M"),
    sugar: pick(recipe.sugars, 100),
    ice: pick(recipe.ices, "binhthuong"),
    addons: [],
  };
}

export function toggleAddon(
  addons: IngredientId[],
  id: IngredientId
): IngredientId[] {
  return addons.includes(id) ? addons.filter((a) => a !== id) : [...addons, id];
}
