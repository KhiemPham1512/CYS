// Tính bước cụ thể cho một đơn và câu chữ hiện cho người dùng (Sổ công thức, thẻ công thức, tem ly).
import { INGREDIENTS, type IngredientId } from "./ingredients";
import type {
  Amount,
  AmountRule,
  DrinkOptions,
  IceLevel,
  Recipe,
  ResolvedStep,
  SugarLevel,
  ToppingDose,
  Unit,
  When,
} from "./types";

function matches(when: When, o: DrinkOptions): boolean {
  return (
    (!when.size || when.size.includes(o.size)) &&
    (!when.sugar || when.sugar.includes(o.sugar)) &&
    (!when.ice || when.ice.includes(o.ice)) &&
    (!when.addon || o.addons.some((a) => when.addon!.includes(a)))
  );
}

/** `null` = bỏ bước (dòng khớp ghi null, hoặc không dòng nào khớp). */
function pickAmount(rule: AmountRule, o: DrinkOptions): Amount | null {
  if (!("cases" in rule)) return rule;
  return rule.cases.find((c) => matches(c.when, o))?.amount ?? null;
}

export function resolveRecipe(
  recipe: Recipe,
  options: DrinkOptions,
  doses: ToppingDose[]
): ResolvedStep[] {
  const out: ResolvedStep[] = [];
  for (const s of recipe.steps) {
    if (s.when && !matches(s.when, options)) continue;
    const step: ResolvedStep = { kind: s.kind };
    if (s.item) step.item = s.item;
    if (s.amount) {
      const amount = pickAmount(s.amount, options);
      if (!amount) continue;
      step.amount = amount;
    }
    if (s.into) step.into = s.into;
    if (s.coat) step.coat = s.coat;
    if (s.lid) step.lid = s.lid;
    if (s.note) step.note = s.note;
    out.push(step);
  }
  if (!recipe.addons) return out;
  // Topping gọi thêm vào ngay sau bước lấy ly, trước sốt và đá (spec §3); thiếu liều thì bỏ qua.
  const extra = options.addons.flatMap((item): ResolvedStep[] => {
    const d = doses.find((x) => x.item === item);
    if (!d) return [];
    return [
      {
        kind: "topping",
        item,
        amount: d.amount,
        ...(d.coat ? { coat: true } : {}),
        addon: true,
      },
    ];
  });
  out.splice(out.findIndex((s) => s.kind === "cup") + 1, 0, ...extra);
  return out;
}

/** Lựa chọn hợp lệ của một món (size, độ đường, mức đá). */
export function allowedOptions(recipe: Recipe) {
  return { sizes: recipe.sizes, sugars: recipe.sugars, ices: recipe.ices };
}

export const ICE_LABELS: Record<IceLevel, string> = {
  nhieu: "Nhiều đá",
  binhthuong: "Đá bình thường",
  it: "Ít đá",
  khong: "Không đá",
};

export function sugarLabel(s: SugarLevel): string {
  return s === 0 ? "Không đường" : `${s}% đường`;
}

const UNIT_LABELS: Record<Unit, string> = {
  va: "vá",
  cc: "cc",
  ml: "ml",
  g: "g",
  mieng: "miếng",
  lat: "lát",
  vien: "viên",
  tam: "tấm",
  cai: "cái",
};

const nameOf = (id?: IngredientId) => (id ? INGREDIENTS[id].name : "");
export const num = (n: number) => String(n).replace(".", ",");
export const unitText = (u: Unit) => UNIT_LABELS[u];

/** "2 vá" / "tới vạch 500" / "đầy ly"; `name` đặt giữa số lượng và vạch theo cách nói tự nhiên. */
function withAmount(verb: string, name: string, a?: Amount): string {
  if (!a) return `${verb} ${name}`;
  if ("n" in a) return `${verb} ${num(a.n)} ${UNIT_LABELS[a.unit]} ${name}`;
  if ("mark" in a) return `${verb} ${name} tới vạch ${num(a.mark)}`;
  return `${verb} ${name} đầy ly`;
}

/** Câu tiếng Việt cho một bước, vd. "Múc 2 vá Hạt é". Có `options` thì bước lấy ly ghi size. */
export function describeStep(
  step: ResolvedStep,
  options?: DrinkOptions
): string {
  const name = nameOf(step.item);
  const toPitcher = step.into === "pitcher";
  switch (step.kind) {
    case "cup":
      return options
        ? `Lấy ly size ${options.size}, dán tem`
        : "Lấy ly, dán tem";
    case "topping": {
      const a = step.amount;
      const verb = a && "n" in a && a.unit === "va" ? "Múc" : "Cho";
      return (
        withAmount(verb, name, a) +
        (step.coat ? ", tráng đều thành ly" : "") +
        (step.addon ? " (gọi thêm)" : "")
      );
    }
    case "pour": {
      const a = step.amount;
      const verb =
        a && "n" in a && (a.unit === "cc" || toPitcher) ? "Đong" : "Rót";
      return withAmount(verb, name, a) + (toPitcher ? " vào ca trà" : "");
    }
    case "ice":
      return withAmount("Cho", "đá", step.amount);
    case "muddle":
      return name ? `Dầm ${name}` : "Dầm đều";
    case "stir":
      return toPitcher ? "Khuấy đều ca trà" : "Khuấy đều";
    case "transfer":
      return "Đổ ca trà vào ly";
    case "add":
      return withAmount("Thêm", name, step.amount);
    case "lid":
      return `Đậy nắp ${step.lid === "cheese" ? "kem cheese" : "bằng"}, dán chéo băng keo`;
    case "seal":
      return "Ép ly";
    case "shake":
      return "Lắc đều";
  }
}

/** Câu ngắn cho đơn, vd. "Size L · 50% đường · Ít đá · + Hạt é". Món một mức đường → "Độ ngọt cố định". */
export function describeOptions(
  o: DrinkOptions,
  recipe?: Pick<Recipe, "sugars">
): string {
  const sugar =
    recipe?.sugars.length === 1 ? "Độ ngọt cố định" : sugarLabel(o.sugar);
  const parts = [`Size ${o.size}`, sugar, ICE_LABELS[o.ice]];
  if (o.addons.length) parts.push(`+ ${o.addons.map(nameOf).join(", ")}`);
  return parts.join(" · ");
}
