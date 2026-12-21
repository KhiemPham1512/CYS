// Tạo đơn (spec §5.4): món rút từ bộ bài xáo, lựa chọn ngẫu nhiên trong những gì món cho phép.
import type { IngredientId } from "../../recipes/ingredients";
import { allowedOptions, resolveRecipe } from "../../recipes/resolve";
import type {
  DrinkOptions,
  Recipe,
  ResolvedStep,
  ToppingDose,
} from "../../recipes/types";
import type { Ctx } from "./ctx";
import { pick, shuffle, type Rng } from "./rng";

/** Rút món kế; hết bộ thì xáo lại toàn bộ thực đơn (mọi món ra một lượt rồi mới lặp). */
export function drawRecipe(c: Ctx): Recipe | undefined {
  const recipes = c.s.recipes ?? [];
  if (!recipes.length) return undefined;
  if (!c.s.deck.length)
    c.s.deck = shuffle(
      c.rng,
      recipes.map((r) => r.id)
    );
  const id = c.s.deck[0];
  c.s.deck = c.s.deck.slice(1);
  return recipes.find((r) => r.id === id) ?? drawRecipe(c);
}

/** Size/đường/đá trong lựa chọn món có; 0–2 topping gọi thêm khác nhau (mỗi cái với xác suất addonRate). */
export function makeOptions(
  rng: Rng,
  recipe: Recipe,
  doses: ToppingDose[],
  addonRate: number
): DrinkOptions {
  const { sizes, sugars, ices } = allowedOptions(recipe);
  const options: DrinkOptions = {
    size: pick(rng, sizes),
    sugar: pick(rng, sugars),
    ice: pick(rng, ices),
    addons: [],
  };
  if (!recipe.addons) return options;
  const pool: IngredientId[] = doses.map((d) => d.item);
  const addons: IngredientId[] = [];
  while (addons.length < 2 && pool.length && rng.next() < addonRate)
    addons.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  return { ...options, addons };
}

/** Bước cụ thể của đơn. Không có ca đặc biệt (Dễ/Vừa): bỏ các bước có điều kiện `when` của món. */
export function orderSteps(
  recipe: Recipe,
  options: DrinkOptions,
  doses: ToppingDose[],
  specials: boolean
): ResolvedStep[] {
  const r = specials
    ? recipe
    : { ...recipe, steps: recipe.steps.filter((st) => !st.when) };
  return resolveRecipe(r, options, doses);
}
