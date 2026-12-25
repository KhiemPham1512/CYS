import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { resolveRecipe } from "../../recipes/resolve";
import type { DrinkOptions, ResolvedStep } from "../../recipes/types";
import { DIFFICULTY } from "../engine/config";
import { createGame, reduce } from "../engine/game";
import type { Difficulty, GameAction, GameState } from "../engine/types";
import { scoopText } from "./zones/logic";
import { cheeseAction, cheeseStart, swipeAction, swipeScoops } from "./zoom";

const M: DrinkOptions = {
  size: "M",
  sugar: 100,
  ice: "binhthuong",
  addons: [],
};

function withSteps(
  steps: ResolvedStep[],
  matched: number[],
  difficulty: Difficulty = "de"
): GameState {
  const s = createGame({
    config: DIFFICULTY[difficulty],
    recipes: FIXTURE_RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["a"], special: [] },
    seed: 1,
  });
  return {
    ...s,
    orders: [
      {
        id: "o1",
        recipeId: "fx-kem-may",
        options: M,
        customerId: "c1",
        labelPrinted: true,
        cupId: "k1",
        steps,
      },
    ],
    cups: [
      {
        id: "k1",
        size: "M",
        orderId: "o1",
        done: [],
        pitcher: [],
        sealed: false,
        matched,
      },
    ],
    selectedCupId: "k1",
  };
}

const kemMay = () => {
  const steps = resolveRecipe(
    FIXTURE_RECIPES.find((r) => r.id === "fx-kem-may")!,
    M,
    FIXTURE_DOSES
  );
  return (item: string) => {
    const at = steps.findIndex((s) => s.item === item);
    return withSteps(
      steps,
      steps.slice(0, at).map((_, i) => i)
    );
  };
};

const run = (s: GameState, ...actions: (GameAction | undefined)[]) =>
  actions.reduce<GameState>((acc, a) => (a ? reduce(acc, a) : acc), s);

const LID: GameAction = { type: "lid", lid: "cheese" };
const KHOAI: ResolvedStep[] = [
  { kind: "cup" },
  { kind: "topping", item: "khoai_mon", amount: { n: 1.5, unit: "va" } },
  { kind: "lid", lid: "cheese" },
];

describe("swipeScoops", () => {
  it("kem vani: quẹt một đường là một viên, chạm nhẹ thì không", () => {
    expect(swipeScoops("kem_vani", 0.05, 0)).toBe(0);
    expect(swipeScoops("kem_vani", 0.3, 0)).toBe(1);
    expect(swipeScoops("kem_vani", 0, 0.3)).toBe(1);
    expect(swipeScoops("kem_vani", -0.95, 0)).toBe(1);
  });

  it("khoai môn: quẹt ngắn nửa vá, quẹt dài một vá", () => {
    expect(swipeScoops("khoai_mon", 0.05, 0)).toBe(0);
    expect(swipeScoops("khoai_mon", 0.3, 0)).toBe(0.5);
    expect(swipeScoops("khoai_mon", -0.8, 0)).toBe(1);
  });

  it("khoai môn: quẹt ngắn rồi kéo thẳng lên ly vẫn là nửa vá", () => {
    expect(swipeScoops("khoai_mon", 0.35, -0.6)).toBe(0.5);
  });
});

describe("swipeAction", () => {
  it("một viên kem vani khớp Công thức, không bị trừ điểm", () => {
    const s = kemMay()("kem_vani");
    const next = run(s, swipeAction(s, "kem_vani", 1));
    expect(next.cups[0].part).toMatchObject({
      kind: "add",
      item: "kem_vani",
      amount: { n: 1, unit: "vien" },
    });
    expect(next.score).toBe(s.score);
  });

  it("khoai môn 1,5 vá = một quẹt dài và một quẹt ngắn", () => {
    const s = withSteps(KHOAI, [0]);
    const next = run(
      s,
      swipeAction(s, "khoai_mon", 1),
      swipeAction(s, "khoai_mon", 0.5)
    );
    expect(scoopText(next, "khoai_mon")).toBe("1,5 / 1,5 vá");
    const done = run(next, LID);
    expect(done.cups[0].matched).toEqual([0, 1, 2]);
    expect(done.score).toBe(s.score);
  });

  it("khoai môn gọi thêm ghi theo viên: vẫn nhận nửa phần và đúng đơn vị", () => {
    const s = withSteps(
      [
        KHOAI[0],
        { kind: "topping", item: "khoai_mon", amount: { n: 1, unit: "vien" } },
      ],
      [0]
    );
    expect(swipeAction(s, "khoai_mon", 0.5)).toEqual({
      type: "topping",
      item: "khoai_mon",
      amount: { n: 0.5, unit: "vien" },
      part: true,
    });
  });
});

describe("kem cheese", () => {
  it("rót hai lần cộng dồn tới đúng lượng rồi mới chấm", () => {
    const s = kemMay()("kem_cheese");
    expect(cheeseStart(s)).toBe(0);
    const half = run(s, cheeseAction(0, 25.4));
    expect(cheeseStart(half)).toBe(25);
    const full = run(half, cheeseAction(25, 40.2));
    expect(cheeseStart(full)).toBe(40);
    const done = run(full, LID);
    expect(done.cups[0].done[0].amount).toEqual({ n: 40, unit: "g" });
    expect(done.score).toBe(s.score);
  });

  it("chưa rót thêm gì thì không gửi", () => {
    expect(cheeseAction(25, 25.3)).toBeUndefined();
  });
});
