// Kiểm dữ liệu Công thức đọc từ DB (ranh giới tin cậy): trả danh sách lỗi thay vì ném; món hỏng thì
// `recipe` bỏ trống. Kết quả chỉ giữ các trường của hợp đồng (bỏ trường lạ). `null` ở trường tùy chọn = không có.
// Lỗi dạng "bước 3: đơn vị lạ 'x'" để người chép Công thức sửa đúng chỗ.
import { INGREDIENTS, isIngredientId } from "./ingredients";
import {
  ICE_LEVELS,
  SIZES,
  SUGAR_LEVELS,
  type Amount,
  type AmountRule,
  type Recipe,
  type Step,
  type StepKind,
  type ToppingDose,
  type Unit,
  type When,
} from "./types";

const STEP_KINDS: StepKind[] = [
  "cup",
  "topping",
  "pour",
  "ice",
  "muddle",
  "stir",
  "transfer",
  "add",
  "lid",
  "seal",
  "shake",
];
const UNITS: Unit[] = [
  "va",
  "cc",
  "ml",
  "g",
  "mieng",
  "lat",
  "vien",
  "tam",
  "cai",
];
const NEEDS_ITEM: StepKind[] = ["topping", "pour", "add"];
const NEEDS_AMOUNT: StepKind[] = ["topping", "pour", "ice"];

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const isText = (x: unknown): x is string =>
  typeof x === "string" && x.trim() !== "";
const isPositive = (x: unknown) =>
  typeof x === "number" && Number.isFinite(x) && x > 0;
const has = (o: Obj, k: string) => o[k] !== undefined && o[k] !== null;

/** Danh sách không rỗng, không trùng, mỗi phần tử qua `ok`. `p` = tiền tố chỗ lỗi ("bước 2: "). */
function parseList<T>(
  x: unknown,
  ok: (v: unknown) => boolean,
  name: string,
  p: string,
  errors: string[]
): T[] {
  if (!Array.isArray(x)) {
    errors.push(`${p}${name} phải là danh sách`);
    return [];
  }
  if (x.length === 0) errors.push(`${p}${name} rỗng`);
  x.forEach((v, i) => {
    if (!ok(v)) errors.push(`${p}${name} lạ '${v}'`);
    else if (x.indexOf(v) !== i) errors.push(`${p}${name} trùng '${v}'`);
  });
  return x as T[];
}

const inList =
  (list: readonly unknown[]) =>
  (v: unknown): boolean =>
    list.includes(v);

function parseAmount(x: unknown, p: string, errors: string[]): Amount {
  const keys = isObj(x) ? Object.keys(x).sort().join(",") : "";
  if (isObj(x) && keys === "n,unit") {
    if (!UNITS.includes(x.unit as Unit))
      errors.push(`${p}đơn vị lạ '${x.unit}'`);
    if (!isPositive(x.n)) errors.push(`${p}số lượng phải lớn hơn 0`);
    return { n: x.n as number, unit: x.unit as Unit };
  }
  if (isObj(x) && keys === "mark") {
    if (!isPositive(x.mark)) errors.push(`${p}vạch phải lớn hơn 0`);
    return { mark: x.mark as number };
  }
  if (isObj(x) && keys === "full" && x.full === true) return { full: true };
  errors.push(`${p}lượng không hợp lệ`);
  return { full: true };
}

function parseWhen(x: unknown, p: string, errors: string[]): When {
  if (!isObj(x)) {
    errors.push(`${p}điều kiện không hợp lệ`);
    return {};
  }
  const when: When = {};
  for (const k of Object.keys(x)) {
    if (k === "size") when.size = parseList(x[k], inList(SIZES), k, p, errors);
    else if (k === "sugar")
      when.sugar = parseList(x[k], inList(SUGAR_LEVELS), k, p, errors);
    else if (k === "ice")
      when.ice = parseList(x[k], inList(ICE_LEVELS), k, p, errors);
    else if (k === "addon")
      when.addon = parseList(x[k], isIngredientId, k, p, errors);
    else errors.push(`${p}điều kiện lạ '${k}'`);
  }
  return when;
}

function parseRule(x: unknown, p: string, errors: string[]): AmountRule {
  if (!isObj(x) || !("cases" in x)) return parseAmount(x, p, errors);
  if (!Array.isArray(x.cases) || x.cases.length === 0) {
    errors.push(`${p}cases rỗng`);
    return { cases: [] };
  }
  const at = p.slice(0, -2); // "bước 2: " → "bước 2"
  return {
    cases: x.cases.map((c, i) => {
      const pc = `${at}, dòng ${i + 1}: `;
      if (!isObj(c) || !("when" in c)) {
        errors.push(`${pc}điều kiện không hợp lệ`);
        return { when: {}, amount: null };
      }
      return {
        when: parseWhen(c.when, pc, errors),
        amount: c.amount === null ? null : parseAmount(c.amount, pc, errors),
      };
    }),
  };
}

function parseStep(x: unknown, i: number, errors: string[]): Step {
  const p = `bước ${i + 1}: `;
  if (!isObj(x)) {
    errors.push(`${p}không hợp lệ`);
    return { kind: "cup" };
  }
  const kind = x.kind as StepKind;
  if (!STEP_KINDS.includes(kind)) errors.push(`${p}loại lạ '${x.kind}'`);
  if (i === 0 && kind !== "cup") errors.push(`${p}phải là lấy ly (cup)`);
  const step: Step = { kind };
  if (has(x, "item")) {
    if (isIngredientId(x.item)) step.item = x.item;
    else errors.push(`${p}nguyên liệu lạ '${x.item}'`);
  } else if (NEEDS_ITEM.includes(kind)) errors.push(`${p}thiếu nguyên liệu`);
  if (has(x, "amount")) step.amount = parseRule(x.amount, p, errors);
  else if (NEEDS_AMOUNT.includes(kind)) errors.push(`${p}thiếu lượng`);
  if (has(x, "into")) {
    if (x.into === "cup" || x.into === "pitcher") step.into = x.into;
    else errors.push(`${p}đích lạ '${x.into}'`);
  }
  if (has(x, "coat")) {
    if (typeof x.coat === "boolean") step.coat = x.coat;
    else errors.push(`${p}coat phải là đúng/sai`);
  }
  if (kind === "lid" || has(x, "lid")) {
    if (x.lid === "bang" || x.lid === "cheese") step.lid = x.lid;
    else errors.push(`${p}loại nắp lạ '${x.lid}'`);
  }
  if (has(x, "when")) step.when = parseWhen(x.when, p, errors);
  if (has(x, "note")) {
    if (typeof x.note === "string") step.note = x.note;
    else errors.push(`${p}ghi chú phải là chữ`);
  }
  return step;
}

/** `row`: một dòng bảng recipes (id, name, group_name, sort, sizes, sugars, ices, addons, steps, notes). */
export function parseRecipe(row: unknown): {
  recipe?: Recipe;
  errors: string[];
} {
  if (!isObj(row)) return { errors: ["dòng không hợp lệ"] };
  const errors: string[] = [];
  if (!isText(row.id)) errors.push("thiếu id");
  if (!isText(row.name)) errors.push("thiếu tên món");
  if (!isText(row.group_name)) errors.push("thiếu nhóm món");
  if (typeof row.sort !== "number" || !Number.isFinite(row.sort))
    errors.push("thứ tự không phải số");
  const sizes = parseList<Recipe["sizes"][number]>(
    row.sizes,
    inList(SIZES),
    "sizes",
    "",
    errors
  );
  const sugars = parseList<Recipe["sugars"][number]>(
    row.sugars,
    inList(SUGAR_LEVELS),
    "sugars",
    "",
    errors
  );
  const ices = parseList<Recipe["ices"][number]>(
    row.ices,
    inList(ICE_LEVELS),
    "ices",
    "",
    errors
  );
  if (typeof row.addons !== "boolean") errors.push("addons phải là đúng/sai");
  let steps: Step[] = [];
  if (!Array.isArray(row.steps)) errors.push("steps phải là danh sách");
  else if (row.steps.length === 0) errors.push("steps rỗng");
  else steps = row.steps.map((s, i) => parseStep(s, i, errors));
  const notes = has(row, "notes") ? row.notes : [];
  if (!Array.isArray(notes) || !notes.every((n) => typeof n === "string"))
    errors.push("ghi chú phải là danh sách chữ");
  if (errors.length) return { errors };
  return {
    recipe: {
      id: row.id as string,
      name: row.name as string,
      group: row.group_name as string,
      sort: row.sort as number,
      sizes,
      sugars,
      ices,
      addons: row.addons as boolean,
      steps,
      notes: notes as string[],
    },
    errors,
  };
}

/** `row`: một dòng bảng recipe_toppings (item, amount, coat, grams). */
export function parseToppingDose(row: unknown): {
  dose?: ToppingDose;
  errors: string[];
} {
  if (!isObj(row)) return { errors: ["dòng không hợp lệ"] };
  const errors: string[] = [];
  if (!isIngredientId(row.item)) errors.push(`nguyên liệu lạ '${row.item}'`);
  else if (INGREDIENTS[row.item].kind !== "topping")
    errors.push(`'${row.item}' không phải topping`);
  const amount = parseAmount(row.amount, "", errors);
  if (has(row, "coat") && typeof row.coat !== "boolean")
    errors.push("coat phải là đúng/sai");
  if (has(row, "grams") && !isPositive(row.grams))
    errors.push("grams phải là số dương");
  if (errors.length) return { errors };
  const dose: ToppingDose = { item: row.item as ToppingDose["item"], amount };
  if (row.coat === true) dose.coat = true;
  if (has(row, "grams")) dose.grams = row.grams as number;
  return { dose, errors };
}
