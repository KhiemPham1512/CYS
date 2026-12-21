// Kiểm Công thức thật chép tay ở `.local-artifacts/recipes/` (không có trong repo: bỏ qua khi thiếu).
// a.json, b.json: mảng Recipe bỏ `id`, thêm `page`; toppings.json: mảng ToppingDose.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRecipe, parseToppingDose } from "./parse";
import { describeStep, resolveRecipe } from "./resolve";
import type { IngredientId } from "./ingredients";
import type { Recipe, ToppingDose } from "./types";

const DIR = join(process.cwd(), ".local-artifacts", "recipes");
const files = existsSync(DIR)
  ? readdirSync(DIR).filter((f) => f.endsWith(".json"))
  : [];
const read = (f: string) => JSON.parse(readFileSync(join(DIR, f), "utf8"));

const recipeFiles = files.filter((f) => f !== "toppings.json");
const problems: string[] = [];
const recipes: Recipe[] = [];
for (const f of recipeFiles) {
  (read(f) as Record<string, unknown>[]).forEach((r, i) => {
    const { group, page: _page, ...rest } = r;
    const out = parseRecipe({ id: `${f}#${i}`, group_name: group, ...rest });
    const where = `${f} #${i + 1} ${r.name} (trang ${r.page})`;
    for (const e of out.errors) problems.push(`${where}: ${e}`);
    if (out.recipe) recipes.push(out.recipe);
  });
}
const doses: ToppingDose[] = [];
if (files.includes("toppings.json"))
  (read("toppings.json") as unknown[]).forEach((d, i) => {
    const out = parseToppingDose(d);
    for (const e of out.errors) problems.push(`toppings.json #${i + 1}: ${e}`);
    if (out.dose) doses.push(out.dose);
  });

describe.skipIf(files.length === 0)("Công thức thật trên máy", () => {
  it("mọi món và liều topping hợp lệ", () => {
    expect(problems).toEqual([]);
  });

  it("mọi tổ hợp size × đường × đá × topping gọi thêm tính được và ra câu", () => {
    const addonSets: IngredientId[][] = [
      [],
      ...doses.map((d) => [d.item]),
      doses.slice(0, 2).map((d) => d.item),
    ];
    const bad: string[] = [];
    for (const r of recipes)
      for (const size of r.sizes)
        for (const sugar of r.sugars)
          for (const ice of r.ices)
            for (const addons of r.addons ? addonSets : [[]]) {
              const o = { size, sugar, ice, addons };
              try {
                for (const s of resolveRecipe(r, o, doses))
                  if (/undefined/.test(describeStep(s, o)))
                    bad.push(`${r.name} ${JSON.stringify(o)}: ${s.kind}`);
              } catch (e) {
                bad.push(`${r.name} ${JSON.stringify(o)}: ${e}`);
              }
            }
    expect(bad).toEqual([]);
  });
});
