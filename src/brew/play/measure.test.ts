import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import type { IngredientId } from "../../recipes/ingredients";
import type { Recipe, Step } from "../../recipes/types";
import { createGame, reduce } from "../engine/game";
import type {
  Difficulty,
  DifficultyConfig,
  GameAction,
  GameState,
} from "../engine/types";
import {
  type Bottle,
  type CupCc,
  MEASURE_CUPS,
  MEASURE_SECONDS,
  MEASURE_STEP,
  type MeasuredCup,
  type MeasureUnit,
  bottleFor,
  cupFor,
  dropCup,
  isLiquid,
  measureRefusal,
  measuredAmount,
} from "./measure";

function testConfig(difficulty: Difficulty = "vua"): DifficultyConfig {
  return {
    difficulty,
    shiftMs: 120_000,
    maxCustomers: 3,
    maxCups: 3,
    patienceMs: 60_000,
    tolerance: 0.15,
    inputMode: "guided",
    hint: "always",
    peekPenalty: 0,
    manualDoors: false,
    doorOpenLimitMs: 10_000,
    addonRate: 0,
    specialEvery: 1000,
    specials: false,
  };
}

function fromRecipe(recipe: Recipe, difficulty: Difficulty = "vua"): GameState {
  let s = createGame({
    config: testConfig(difficulty),
    recipes: [recipe],
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["meo1"], special: [] },
    seed: 7,
  });
  s = reduce(s, { type: "tick", ms: 1000 });
  const o = s.orders[0];
  s = reduce(s, { type: "takeOrder", customerId: o.customerId });
  return reduce(s, { type: "takeCup", size: o.options.size, orderId: o.id });
}

function game(steps: Step[], difficulty: Difficulty = "vua"): GameState {
  return fromRecipe(
    {
      id: "t",
      name: "Trà Thử",
      group: "Thử",
      sort: 1,
      sizes: ["M"],
      sugars: [100],
      ices: ["it"],
      addons: false,
      steps: [{ kind: "cup" }, ...steps],
      notes: [],
    },
    difficulty
  );
}

const run = (s: GameState, ...as: GameAction[]) => as.reduce(reduce, s);

const measured = (
  item: IngredientId,
  n: number,
  unit: MeasureUnit = "cc"
): MeasuredCup => ({ item, amount: { n, unit } });

describe("constants and cupFor", () => {
  it("exports measuring cup constants and seconds", () => {
    const cups: readonly CupCc[] = MEASURE_CUPS;
    expect(cups).toEqual([50, 100, 500]);
    expect(MEASURE_STEP).toEqual({ 50: 5, 100: 10, 500: 50 });
    expect(MEASURE_SECONDS).toEqual({ de: 5, vua: 3.5, kho: 3 });
  });

  it("cupFor selects 50, 100, or 500 by amount", () => {
    expect(cupFor(1)).toBe(50);
    expect(cupFor(50)).toBe(50);
    expect(cupFor(51)).toBe(100);
    expect(cupFor(100)).toBe(100);
    expect(cupFor(101)).toBe(500);
    expect(cupFor(500)).toBe(500);
  });
});

describe("measuredAmount", () => {
  it("clamps to 0..size and rounds to 1 for 50/100 and 5 for 500", () => {
    expect(measuredAmount(-5, 50)).toBe(0);
    expect(measuredAmount(0, 50)).toBe(0);
    expect(measuredAmount(23.4, 50)).toBe(23);
    expect(measuredAmount(23.6, 50)).toBe(24);
    expect(measuredAmount(70, 50)).toBe(50);

    expect(measuredAmount(-1, 100)).toBe(0);
    expect(measuredAmount(47.5, 100)).toBe(48);
    expect(measuredAmount(99.4, 100)).toBe(99);
    expect(measuredAmount(120, 100)).toBe(100);

    expect(measuredAmount(-5, 500)).toBe(0);
    expect(measuredAmount(12, 500)).toBe(10);
    expect(measuredAmount(13, 500)).toBe(15);
    expect(measuredAmount(152.4, 500)).toBe(150);
    expect(measuredAmount(600, 500)).toBe(500);
  });
});

describe("isLiquid", () => {
  it("covers bottled kinds only", () => {
    for (const id of [
      "sot_socola",
      "sua_tuoi",
      "ca_phe",
      "chanh_day",
      "nuoc_loc",
    ] as const)
      expect(isLiquid(id)).toBe(true);
    expect(isLiquid("da")).toBe(false);
    expect(isLiquid("tep_cam")).toBe(false);
  });
});

describe("measureRefusal", () => {
  const sauce = game([
    { kind: "pour", item: "sua_dac", amount: { n: 25, unit: "cc" } },
  ]);

  it("accepts the recipe cup when it is empty", () => {
    expect(measureRefusal(sauce, "sua_dac", 50, {})).toBeUndefined();
  });

  it("refuses a full cup and a cup of the wrong size", () => {
    expect(
      measureRefusal(sauce, "sua_dac", 50, { 50: measured("sua_dac", 10) })
    ).toBe("Cúp 50 đang đầy, đổ ra đã");
    expect(measureRefusal(sauce, "sua_dac", 100, {})).toBe(
      "Sữa đặc đong bằng cúp 50"
    );
  });

  it("allows any empty cup for a bottle outside the order", () => {
    expect(measureRefusal(sauce, "sot_socola", 500, {})).toBeUndefined();
  });

  it("refuses a step that is not measured with a cup", () => {
    const line = game([
      { kind: "pour", item: "ca_phe", amount: { mark: 200 } },
    ]);
    expect(measureRefusal(line, "ca_phe", 500, {})).toBe(
      "Cà phê không đong bằng cúp"
    );
  });
});

describe("bottleFor", () => {
  const cafe = FIXTURE_RECIPES.find((r) => r.id === "fx-ca-phe-may")!;
  const suaMay = FIXTURE_RECIPES.find((r) => r.id === "fx-sua-may")!;
  const kemMay = FIXTURE_RECIPES.find((r) => r.id === "fx-kem-may")!;

  it("returns unit, cup, and target for unmatched cc or ml steps", () => {
    const s = fromRecipe(cafe);
    const suaDac: Bottle | undefined = bottleFor(s, "sua_dac");
    expect(suaDac).toEqual({ unit: "cc", cup: 50, target: 25 });
    expect(bottleFor(s, "ca_phe")).toEqual({
      unit: "ml",
      cup: 500,
      target: 60,
    });

    const sk = fromRecipe(kemMay);
    const cup = sk.cups[0];
    expect(bottleFor(sk, "sua_tuoi")).toEqual({
      unit: "ml",
      cup: 500,
      target: cup.size === "M" ? 150 : 220,
    });

    const sj = game([
      { kind: "pour", item: "chanh_day", amount: { n: 80, unit: "ml" } },
    ]);
    expect(bottleFor(sj, "chanh_day")).toEqual({
      unit: "ml",
      cup: 100,
      target: 80,
    });
  });

  it("returns undefined for mark/full steps and non-liquid kinds", () => {
    const sm = fromRecipe(suaMay);
    expect(bottleFor(sm, "olong_co")).toBeUndefined();
    expect(bottleFor(sm, "hat_e")).toBeUndefined();
    expect(bottleFor(sm, "da")).toBeUndefined();

    const sMark = game([
      { kind: "pour", item: "sua_tuoi", amount: { mark: 400 } },
      { kind: "pour", item: "chanh_day", amount: { full: true } },
      { kind: "add", item: "kem_cheese", amount: { n: 40, unit: "g" } },
      { kind: "add", item: "tam_lot" },
    ]);
    expect(bottleFor(sMark, "sua_tuoi")).toBeUndefined();
    expect(bottleFor(sMark, "chanh_day")).toBeUndefined();
    expect(bottleFor(sMark, "kem_cheese")).toBeUndefined();
    expect(bottleFor(sMark, "tam_lot")).toBeUndefined();
  });

  it("omits cup and target when no unmatched step exists", () => {
    const s = fromRecipe(cafe);
    expect(bottleFor(s, "sua_tuoi")).toEqual({ unit: "ml" });
    expect(bottleFor(s, "kem_beo")).toEqual({ unit: "cc" });
    expect(bottleFor(s, "chanh_day")).toEqual({ unit: "cc" });

    const sDone = run(s, {
      type: "pour",
      item: "sua_dac",
      amount: { n: 25, unit: "cc" },
      into: "cup",
    });
    expect(bottleFor(sDone, "sua_dac")).toEqual({ unit: "cc" });

    const sDoneCafe = run(sDone, {
      type: "pour",
      item: "ca_phe",
      amount: { n: 60, unit: "ml" },
      into: "cup",
    });
    expect(bottleFor(sDoneCafe, "ca_phe")).toEqual({ unit: "ml" });
  });

  it("handles nuoc_loc only when step unit is cc", () => {
    expect(bottleFor(fromRecipe(cafe), "nuoc_loc")).toBeUndefined();
    expect(
      bottleFor(
        game([
          { kind: "pour", item: "nuoc_loc", amount: { n: 40, unit: "cc" } },
        ]),
        "nuoc_loc"
      )
    ).toEqual({ unit: "cc", cup: 50, target: 40 });
    expect(
      bottleFor(
        game([
          { kind: "pour", item: "nuoc_loc", amount: { n: 100, unit: "ml" } },
        ]),
        "nuoc_loc"
      )
    ).toBeUndefined();
    expect(
      bottleFor(
        game([{ kind: "pour", item: "nuoc_loc", amount: { mark: 300 } }]),
        "nuoc_loc"
      )
    ).toBeUndefined();
    expect(
      bottleFor(
        game([{ kind: "pour", item: "nuoc_loc", amount: { full: true } }]),
        "nuoc_loc"
      )
    ).toBeUndefined();
  });
});

describe("dropCup", () => {
  it("returns [] when over is undefined, amount <= 0, no cup, or sealed", () => {
    const s = game([
      { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
    ]);
    expect(dropCup(s, measured("kem_beo", 30), undefined)).toEqual([]);
    expect(dropCup(s, measured("kem_beo", 0), "cup")).toEqual([]);
    expect(dropCup(s, measured("kem_beo", -10), "cup")).toEqual([]);
    expect(
      dropCup(
        { ...s, selectedCupId: undefined },
        measured("kem_beo", 30),
        "cup"
      )
    ).toEqual([]);
    expect(
      dropCup(run(s, { type: "seal" }), measured("kem_beo", 30), "cup")
    ).toEqual([]);
  });

  it("handles step into cup: pours over cup and ignores pitcher", () => {
    const s = game([
      { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
    ]);
    expect(dropCup(s, measured("kem_beo", 30), "cup")).toEqual([
      {
        type: "pour",
        item: "kem_beo",
        amount: { n: 30, unit: "cc" },
        into: "cup",
      },
    ]);
    expect(dropCup(s, measured("kem_beo", 30), "pitcher")).toEqual([]);
  });

  it("handles step into pitcher without mixing", () => {
    const s = game([
      {
        kind: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
      { kind: "transfer" },
    ]);
    expect(dropCup(s, measured("sua_tuoi", 150, "ml"), "pitcher")).toEqual([
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
    ]);
    expect(dropCup(s, measured("sua_tuoi", 150, "ml"), "cup")).toEqual([
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
        direct: true,
      },
    ]);
  });

  it("handles step into pitcher with mixing and transfer timing", () => {
    const withStir = game([
      {
        kind: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
      { kind: "stir", into: "pitcher" },
      { kind: "transfer" },
    ]);
    expect(dropCup(withStir, measured("sua_tuoi", 150, "ml"), "cup")).toEqual([
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
    ]);
    expect(
      dropCup(withStir, measured("sua_tuoi", 150, "ml"), "pitcher")
    ).toEqual([
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
    ]);

    const twoSteps = run(
      game([
        {
          kind: "pour",
          item: "sua_tuoi",
          amount: { n: 150, unit: "ml" },
          into: "pitcher",
        },
        {
          kind: "pour",
          item: "ca_phe",
          amount: { n: 60, unit: "ml" },
          into: "pitcher",
        },
        { kind: "transfer" },
      ]),
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      }
    );
    expect(dropCup(twoSteps, measured("ca_phe", 60, "ml"), "cup")).toEqual([
      {
        type: "pour",
        item: "ca_phe",
        amount: { n: 60, unit: "ml" },
        into: "pitcher",
      },
      { type: "transfer" },
    ]);
    expect(dropCup(twoSteps, measured("ca_phe", 60, "ml"), "pitcher")).toEqual([
      {
        type: "pour",
        item: "ca_phe",
        amount: { n: 60, unit: "ml" },
        into: "pitcher",
      },
    ]);

    const threeSteps = run(
      game([
        {
          kind: "pour",
          item: "sua_tuoi",
          amount: { n: 150, unit: "ml" },
          into: "pitcher",
        },
        {
          kind: "pour",
          item: "ca_phe",
          amount: { n: 60, unit: "ml" },
          into: "pitcher",
        },
        { kind: "stir", into: "pitcher" },
        { kind: "transfer" },
      ]),
      {
        type: "pour",
        item: "sua_tuoi",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      }
    );
    expect(dropCup(threeSteps, measured("ca_phe", 60, "ml"), "cup")).toEqual([
      {
        type: "pour",
        item: "ca_phe",
        amount: { n: 60, unit: "ml" },
        into: "pitcher",
      },
    ]);
  });

  it("pours into drop target when no unmatched pour step exists", () => {
    const s = game([
      { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
    ]);
    expect(dropCup(s, measured("cot_chanh", 20), "cup")).toEqual([
      {
        type: "pour",
        item: "cot_chanh",
        amount: { n: 20, unit: "cc" },
        into: "cup",
      },
    ]);
    expect(dropCup(s, measured("cot_chanh", 20), "pitcher")).toEqual([
      {
        type: "pour",
        item: "cot_chanh",
        amount: { n: 20, unit: "cc" },
        into: "pitcher",
      },
    ]);
  });
});
