// Tính những gì cần vẽ trong ly từ cup.done (TS thuần, test được). Chỉ để vẽ, không chấm điểm.
import type { IngredientId } from "../../recipes/ingredients";
import type { Amount, LidKind } from "../../recipes/types";
import { CUP_FULL_MARK, type Cup } from "../engine/types";
import { INGREDIENT_COLOR } from "./palette";

export type Liquid = { color: string; ml: number };

export type CupLayers = {
  fullMl: number;
  toppings: { item: IngredientId; ml: number }[];
  liquids: Liquid[]; // từ đáy lên
  iceMl: number; // đá tới vạch
  extras: IngredientId[]; // kem, lát chanh, tấm lót (theo thứ tự cho vào)
  lid?: LidKind;
  sealed: boolean;
};

// Thể tích ước chừng chỉ để vẽ cao bao nhiêu (vá, miếng không có ml thật).
const UNIT_ML = {
  va: 40,
  cc: 1,
  ml: 1,
  g: 1,
  mieng: 20,
  lat: 5,
  vien: 15,
  tam: 0,
  cai: 60,
};

export function amountMl(a: Amount, fullMl: number): number {
  if ("full" in a) return fullMl;
  if ("mark" in a) return a.mark;
  return a.n * UNIT_ML[a.unit];
}

export function mixColors(parts: Liquid[]): string {
  const total = parts.reduce((s, p) => s + p.ml, 0) || 1;
  const rgb = [0, 0, 0];
  for (const p of parts) {
    const n = parseInt(p.color.slice(1), 16);
    rgb[0] += ((n >> 16) & 255) * p.ml;
    rgb[1] += ((n >> 8) & 255) * p.ml;
    rgb[2] += (n & 255) * p.ml;
  }
  return (
    "#" +
    rgb
      .map((c) =>
        Math.round(c / total)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

const mix = (ls: Liquid[]): Liquid[] =>
  ls.length < 2
    ? ls
    : [{ color: mixColors(ls), ml: ls.reduce((s, l) => s + l.ml, 0) }];

export function cupLayers(cup: Cup): CupLayers {
  const fullMl = CUP_FULL_MARK[cup.size];
  const out: CupLayers = {
    fullMl,
    toppings: [],
    liquids: [],
    iceMl: 0,
    extras: [],
    sealed: cup.sealed,
  };
  let pitcher: Liquid[] = [];
  for (const s of [...cup.done, ...(cup.part ? [cup.part] : [])]) {
    const ml = s.amount ? amountMl(s.amount, fullMl) : 0;
    switch (s.kind) {
      case "topping":
        if (s.item) out.toppings.push({ item: s.item, ml });
        break;
      case "pour": {
        if (!s.item) break;
        if (s.into === "pitcher" && !s.direct) {
          if (ml > 0) pitcher.push({ color: INGREDIENT_COLOR[s.item], ml });
          break;
        }
        const isLine =
          s.amount !== undefined && ("mark" in s.amount || "full" in s.amount);
        const used = [...out.toppings, ...out.liquids].reduce(
          (sum, l) => sum + l.ml,
          0
        );
        const addMl = isLine ? Math.max(0, ml - used) : ml;
        if (addMl > 0)
          out.liquids.push({ color: INGREDIENT_COLOR[s.item], ml: addMl });
        break;
      }
      case "ice":
        out.iceMl = Math.max(out.iceMl, ml);
        break;
      case "stir":
        if (s.into === "pitcher") pitcher = mix(pitcher);
        else out.liquids = mix(out.liquids);
        break;
      case "shake":
        out.liquids = mix(out.liquids);
        break;
      case "transfer":
        out.liquids.push(...pitcher);
        pitcher = [];
        break;
      case "add":
        if (s.item) out.extras.push(s.item);
        break;
      case "lid":
        out.lid = s.lid;
        break;
      case "seal":
        out.sealed = true;
        break;
    }
  }
  // Không vẽ tràn: cắt lớp trên cùng cho vừa vạch đầy ly.
  let room = fullMl;
  out.liquids = out.liquids
    .map((l) => {
      const ml = Math.min(l.ml, room);
      room -= ml;
      return { ...l, ml };
    })
    .filter((l) => l.ml > 0);
  out.iceMl = Math.min(out.iceMl, fullMl);
  return out;
}
