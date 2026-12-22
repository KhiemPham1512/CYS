import { describe, expect, it } from "vitest";
import type { Recipe, ResolvedStep, ToppingDose } from "../../recipes/types";
import { DIFFICULTY, FIRST_ARRIVAL_MS } from "./config";
import { createGame, reduce } from "./game";
import { toScoops } from "./orders";

describe("toScoops", () => {
  it("đổi topping ghi g sang vá theo liều chuẩn và làm tròn tới 0,5 (tối thiểu 0,5)", () => {
    const doses = [
      { item: "hat_e", amount: { n: 2, unit: "va" }, grams: 80 },
      { item: "thach_q", amount: { n: 1, unit: "va" }, grams: 50 },
      { item: "tc_3q", amount: { n: 1, unit: "va" }, grams: 45 },
      { item: "suong_sao", amount: { n: 1, unit: "va" }, grams: 50 },
    ] as ToppingDose[];

    const steps: ResolvedStep[] = [
      {
        kind: "topping",
        item: "hat_e",
        amount: { n: 40, unit: "g" },
        coat: true,
      },
      { kind: "topping", item: "thach_q", amount: { n: 25, unit: "g" } },
      { kind: "topping", item: "tc_3q", amount: { n: 20, unit: "g" } },
      { kind: "topping", item: "suong_sao", amount: { n: 5, unit: "g" } },
    ];

    expect(toScoops(steps, doses)).toEqual([
      {
        kind: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        coat: true,
      },
      { kind: "topping", item: "thach_q", amount: { n: 0.5, unit: "va" } },
      { kind: "topping", item: "tc_3q", amount: { n: 0.5, unit: "va" } },
      { kind: "topping", item: "suong_sao", amount: { n: 0.5, unit: "va" } },
    ]);
  });

  it("thiếu liều, thiếu grams hoặc liều không phải vá thì mặc định 1 vá", () => {
    const doses = [
      { item: "hat_e", amount: { n: 1, unit: "va" } },
      { item: "pudding_suong_sao", amount: { n: 1, unit: "cai" }, grams: 60 },
    ] as ToppingDose[];

    const steps: ResolvedStep[] = [
      { kind: "topping", item: "thach_dua", amount: { n: 30, unit: "g" } },
      { kind: "topping", item: "hat_e", amount: { n: 30, unit: "g" } },
      {
        kind: "topping",
        item: "pudding_suong_sao",
        amount: { n: 60, unit: "g" },
      },
    ];

    expect(toScoops(steps, doses)).toEqual([
      { kind: "topping", item: "thach_dua", amount: { n: 1, unit: "va" } },
      { kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } },
      {
        kind: "topping",
        item: "pudding_suong_sao",
        amount: { n: 1, unit: "va" },
      },
    ]);
  });

  it("giữ nguyên bước khác (kể cả add ghi g như kem_cheese) và không sửa mảng đầu vào", () => {
    const doses = [
      { item: "hat_e", amount: { n: 2, unit: "va" }, grams: 80 },
    ] as ToppingDose[];

    const cupStep: ResolvedStep = { kind: "cup" };
    const vaStep: ResolvedStep = {
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    };
    const addGramStep: ResolvedStep = {
      kind: "add",
      item: "kem_cheese",
      amount: { n: 40, unit: "g" },
    };
    const sealStep: ResolvedStep = { kind: "seal" };
    const steps: ResolvedStep[] = [
      cupStep,
      { kind: "topping", item: "hat_e", amount: { n: 40, unit: "g" } },
      vaStep,
      addGramStep,
      sealStep,
    ];
    const snapshot = structuredClone(steps);

    const out = toScoops(steps, doses);
    expect(out).not.toBe(steps);
    expect(steps).toEqual(snapshot);
    expect(out[0]).toBe(cupStep);
    expect(out[1]).toEqual({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
    expect(out[2]).toBe(vaStep);
    expect(out[3]).toBe(addGramStep);
    expect(out[4]).toBe(sealStep);
  });
});

describe("tạo đơn trong game", () => {
  it("createGame + tick sinh đơn có bước topping đã đổi sang vá, add ghi g giữ nguyên", () => {
    const recipe: Recipe = {
      id: "fx-tra-gram",
      name: "Trà Thử Gram",
      group: "Trà mẫu",
      sort: 1,
      sizes: ["M"],
      sugars: [100],
      ices: ["binhthuong"],
      addons: false,
      steps: [
        { kind: "cup" },
        { kind: "topping", item: "hat_e", amount: { n: 40, unit: "g" } },
        { kind: "add", item: "kem_cheese", amount: { n: 40, unit: "g" } },
        { kind: "seal" },
      ],
      notes: [],
    };
    const doses = [
      { item: "hat_e", amount: { n: 2, unit: "va" }, grams: 80 },
    ] as ToppingDose[];

    const s0 = createGame({
      config: DIFFICULTY.de,
      recipes: [recipe],
      toppingDoses: doses,
      characterIds: { regular: ["khach_1"], special: [] },
      seed: 1,
    });
    const s1 = reduce(s0, { type: "tick", ms: FIRST_ARRIVAL_MS });

    expect(s1.orders).toHaveLength(1);
    expect(s1.orders[0].steps).toEqual([
      { kind: "cup" },
      { kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } },
      { kind: "add", item: "kem_cheese", amount: { n: 40, unit: "g" } },
      { kind: "seal" },
    ]);
  });
});
