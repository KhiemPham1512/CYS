import { describe, expect, it } from "vitest";
import type { IngredientId } from "../../recipes/ingredients";
import type { Amount } from "../../recipes/types";
import type { Cup, PerformedStep } from "../engine/types";
import { amountMl, cupLayers, mixColors } from "./cupLayers";
import { INGREDIENT_COLOR } from "./palette";

function directPourStep(item: IngredientId, amount: Amount) {
  return {
    kind: "pour" as const,
    item,
    amount,
    into: "pitcher" as const,
    direct: true as const,
  };
}

const cup = (done: Omit<PerformedStep, "at">[], extra?: Partial<Cup>): Cup => ({
  id: "c1",
  size: "M",
  orderId: "o1",
  done: done.map((s, i) => ({ ...s, at: i })),
  pitcher: [],
  sealed: false,
  ...extra,
});

describe("amountMl", () => {
  it("đổi vạch, đầy ly và đơn vị ra ml", () => {
    expect(amountMl({ mark: 400 }, 700)).toBe(400);
    expect(amountMl({ full: true }, 700)).toBe(700);
    expect(amountMl({ n: 120, unit: "ml" }, 700)).toBe(120);
    expect(amountMl({ n: 30, unit: "cc" }, 700)).toBe(30);
    expect(amountMl({ n: 2, unit: "va" }, 700)).toBeGreaterThan(0);
    expect(amountMl({ n: 1, unit: "tam" }, 700)).toBe(0);
  });
});

describe("cupLayers", () => {
  it("rót vào ly thành từng lớp, topping ở đáy, đá theo vạch", () => {
    const l = cupLayers(
      cup([
        { kind: "cup" },
        { kind: "topping", item: "tc_3q", amount: { n: 1, unit: "va" } },
        { kind: "ice", amount: { mark: 500 } },
        {
          kind: "pour",
          item: "hong_tra_co",
          amount: { mark: 300 },
          into: "cup",
        },
        { kind: "pour", item: "sua_tuoi", amount: { n: 100, unit: "ml" } },
      ])
    );
    expect(l.fullMl).toBe(700);
    expect(l.toppings.map((t) => t.item)).toEqual(["tc_3q"]);
    expect(l.iceMl).toBe(500);
    expect(l.liquids).toEqual([
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 260 },
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 100 },
    ]);
  });

  it("khuấy/lắc trộn các lớp nước thành một màu", () => {
    const l = cupLayers(
      cup([
        { kind: "pour", item: "hong_tra_co", amount: { n: 200, unit: "ml" } },
        { kind: "pour", item: "sua_tuoi", amount: { n: 200, unit: "ml" } },
        { kind: "stir", into: "cup" },
      ])
    );
    expect(l.liquids).toEqual([
      {
        color: mixColors([
          { color: INGREDIENT_COLOR.hong_tra_co, ml: 200 },
          { color: INGREDIENT_COLOR.sua_tuoi, ml: 200 },
        ]),
        ml: 400,
      },
    ]);
  });

  it("rót vào ca trà chỉ vào ly khi đổ ca (transfer), khuấy ca không trộn ly", () => {
    const steps: Omit<PerformedStep, "at">[] = [
      { kind: "pour", item: "sua_tuoi", amount: { n: 100, unit: "ml" } },
      {
        kind: "pour",
        item: "olong_co",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
      { kind: "stir", into: "pitcher" },
    ];
    expect(cupLayers(cup(steps)).liquids).toHaveLength(1);
    const l = cupLayers(cup([...steps, { kind: "transfer" }]));
    expect(l.liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 100 },
      { color: INGREDIENT_COLOR.olong_co, ml: 150 },
    ]);
  });

  it("không tràn quá vạch đầy ly; nắp, ép, món rời được ghi lại", () => {
    const l = cupLayers(
      cup(
        [
          { kind: "pour", item: "nuoc_loc", amount: { full: true } },
          { kind: "pour", item: "sua_tuoi", amount: { n: 300, unit: "ml" } },
          { kind: "add", item: "kem_cheese", amount: { n: 1, unit: "va" } },
          { kind: "lid", lid: "cheese" },
        ],
        { size: "L", sealed: true }
      )
    );
    expect(l.fullMl).toBe(1000);
    expect(l.liquids.reduce((s, x) => s + x.ml, 0)).toBe(1000);
    expect(l.extras).toEqual(["kem_cheese"]);
    expect(l.lid).toBe("cheese");
    expect(l.sealed).toBe(true);
  });

  it("rót thẳng (direct) vào ly ngay, không qua danh sách ca trà", () => {
    const directOnly = cupLayers(
      cup([
        { kind: "pour", item: "sua_tuoi", amount: { n: 100, unit: "ml" } },
        directPourStep("hong_tra_co", { n: 200, unit: "ml" }),
      ])
    );
    expect(directOnly.liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 100 },
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 200 },
    ]);

    const mixedSteps = [
      {
        kind: "pour" as const,
        item: "sua_tuoi" as const,
        amount: { n: 100, unit: "ml" as const },
      },
      {
        kind: "pour" as const,
        item: "olong_co" as const,
        amount: { n: 150, unit: "ml" as const },
        into: "pitcher" as const,
      },
      directPourStep("hong_tra_co", { n: 200, unit: "ml" }),
    ];
    expect(cupLayers(cup(mixedSteps)).liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 100 },
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 200 },
    ]);
    expect(
      cupLayers(cup([...mixedSteps, { kind: "transfer" }])).liquids
    ).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 100 },
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 200 },
      { color: INGREDIENT_COLOR.olong_co, ml: 150 },
    ]);
  });

  it("rót tới vạch {mark} hoặc {full} chỉ đổ phần thiếu tới vạch, bỏ lớp 0 ml", () => {
    const toMark = cupLayers(
      cup([
        { kind: "pour", item: "sua_tuoi", amount: { n: 200, unit: "ml" } },
        { kind: "pour", item: "hong_tra_co", amount: { mark: 500 } },
      ])
    );
    expect(toMark.liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 200 },
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 300 },
    ]);

    const toFull = cupLayers(
      cup([
        { kind: "pour", item: "sua_tuoi", amount: { n: 250, unit: "ml" } },
        { kind: "pour", item: "hong_tra_co", amount: { full: true } },
      ])
    );
    expect(toFull.liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 250 },
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 450 },
    ]);

    const skipZero = cupLayers(
      cup([
        { kind: "pour", item: "sua_tuoi", amount: { n: 300, unit: "ml" } },
        { kind: "pour", item: "hong_tra_co", amount: { mark: 200 } },
        { kind: "pour", item: "nuoc_duong", amount: { n: 0, unit: "cc" } },
      ])
    );
    expect(skipZero.liquids).toEqual([
      { color: INGREDIENT_COLOR.sua_tuoi, ml: 300 },
    ]);
  });
});

describe("rót tới vạch khi ly đã có topping", () => {
  it("mặt nước dừng đúng vạch, tính cả phần topping dưới đáy", () => {
    const l = cupLayers(
      cup([
        { kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } },
        { kind: "pour", item: "hong_tra_co", amount: { mark: 500 } },
      ])
    );
    expect(l.toppings[0].ml + l.liquids[0].ml).toBe(500);
  });
});

describe("mixColors", () => {
  it("trung bình theo thể tích", () => {
    expect(
      mixColors([
        { color: "#000000", ml: 1 },
        { color: "#ffffff", ml: 1 },
      ])
    ).toBe("#808080");
  });
});

describe("cup.part", () => {
  it("vẽ cả topping, add và đá đang góp ở cup.part", () => {
    const withTop = cup(
      [{ kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } }],
      {
        part: {
          kind: "topping",
          item: "tc_3q",
          amount: { n: 1.5, unit: "va" },
          at: 2,
        },
      }
    );
    const lt = cupLayers(withTop);
    expect(lt.toppings.map((t) => t.item)).toEqual(["hat_e", "tc_3q"]);
    expect(lt.toppings[1].ml).toBe(60);

    const withIce = cup(
      [{ kind: "pour", item: "sua_tuoi", amount: { n: 200, unit: "ml" } }],
      {
        size: "L",
        part: {
          kind: "ice",
          item: "da",
          amount: { mark: 600 },
          at: 2,
        },
      }
    );
    const li = cupLayers(withIce);
    expect(li.iceMl).toBe(600);
    expect(li.liquids).toEqual([{ color: INGREDIENT_COLOR.sua_tuoi, ml: 200 }]);

    const withExtra = cup([], {
      part: {
        kind: "add",
        item: "kem_cheese",
        amount: { n: 20, unit: "g" },
        at: 1,
      },
    });
    expect(cupLayers(withExtra).extras).toEqual(["kem_cheese"]);
  });
});
