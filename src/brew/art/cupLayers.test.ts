import { describe, expect, it } from "vitest";
import type { Cup, PerformedStep } from "../engine/types";
import { amountMl, cupLayers, mixColors } from "./cupLayers";
import { INGREDIENT_COLOR } from "./palette";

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
      { color: INGREDIENT_COLOR.hong_tra_co, ml: 300 },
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
