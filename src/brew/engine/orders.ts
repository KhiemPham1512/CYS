// Tạo đơn (spec §5.4): món rút từ bộ bài xáo, lựa chọn ngẫu nhiên trong những gì món cho phép.
import type { IngredientId } from "../../recipes/ingredients";
import { allowedOptions } from "../../recipes/resolve";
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
  addonRate: number,
  specials: boolean
): DrinkOptions {
  const { sizes, sugars, ices: allIces } = allowedOptions(recipe);
  // Ca đặc biệt = mức đá phải để đồ ra hộp riêng; Dễ/Vừa không ra (spec §5.3), trừ khi món chỉ có mức đó.
  const plain = allIces.filter(
    (ice) =>
      !recipe.steps.some(
        (st) => st.item === "hop_topping" && st.when?.ice?.includes(ice)
      )
  );
  const ices = specials || !plain.length ? allIces : plain;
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

/** Đổi topping ghi gram sang vá theo liều chuẩn (làm tròn 0,5, tối thiểu 0,5; thiếu liều = 1 vá). */
export function toScoops(
  steps: ResolvedStep[],
  doses: ToppingDose[]
): ResolvedStep[] {
  return steps.map((step) => {
    if (
      step.kind !== "topping" ||
      !step.amount ||
      !("n" in step.amount) ||
      step.amount.unit !== "g"
    )
      return step;
    const dose = doses.find(
      (d) =>
        d.item === step.item &&
        "n" in d.amount &&
        d.amount.unit === "va" &&
        d.amount.n > 0 &&
        typeof d.grams === "number" &&
        Number.isFinite(d.grams) &&
        d.grams > 0
    );
    const scoops =
      dose && "n" in dose.amount && dose.grams
        ? Math.max(
            0.5,
            Math.round((step.amount.n / (dose.grams / dose.amount.n)) * 2) / 2
          )
        : 1;
    return { ...step, amount: { n: scoops, unit: "va" } };
  });
}
