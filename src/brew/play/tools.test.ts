import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { createGame, reduce } from "../engine/game";
import type { DifficultyConfig, GameAction, GameState } from "../engine/types";
import {
  TOOLS,
  orderAlerts,
  toolAction,
  toolEnabled,
  type ToolId,
} from "./tools";

// Cấu hình ca tối giản để test thuần theo lõi mà không phụ thuộc file config.
const BASE_CONFIG: DifficultyConfig = {
  difficulty: "vua",
  shiftMs: 180_000,
  maxCustomers: 3,
  maxCups: 2,
  patienceMs: 60_000,
  tolerance: 0.15,
  inputMode: "guided",
  hint: "peek",
  peekPenalty: 5,
  manualDoors: false,
  doorOpenLimitMs: 8_000,
  addonRate: 0,
  specialEvery: 1000,
  specials: false,
};

const run = (s: GameState, ...as: GameAction[]) =>
  as.reduce((acc, a) => reduce(acc, a), s);

function freshGame(): GameState {
  return createGame({
    config: BASE_CONFIG,
    recipes: FIXTURE_RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["meo1", "cho1"], special: [] },
    seed: 7,
  });
}

function gameWithCup(): GameState {
  const s = run(freshGame(), { type: "tick", ms: 1000 });
  const c = s.customers[0];
  const o = s.orders.find((k) => k.customerId === c.id)!;
  return run(
    s,
    { type: "takeOrder", customerId: c.id },
    { type: "takeCup", size: o.options.size, orderId: o.id }
  );
}

describe("TOOLS", () => {
  it("4 dụng cụ có nhãn ngắn và a11y; khuấy, dầm, lắc là bong bóng riêng", () => {
    expect(TOOLS.map((t) => ({ id: t.id, label: t.label }))).toEqual([
      { id: "lidFlat", label: "Nắp bằng" },
      { id: "lidCheese", label: "Nắp cheese" },
      { id: "pad", label: "Tấm lót" },
      { id: "box", label: "Hộp riêng" },
    ]);
    for (const t of TOOLS) {
      expect(t.a11y.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("toolEnabled", () => {
  it("chưa có ly thì mọi dụng cụ đều tắt", () => {
    const s = run(freshGame(), { type: "tick", ms: 1000 });
    expect(s.selectedCupId).toBeUndefined();
    for (const t of TOOLS) {
      expect(toolEnabled(s, t.id), t.id).toBe(false);
    }
  });

  it("có ly chưa ép thì nắp và đồ phụ đều bật", () => {
    const s = gameWithCup();
    const expected: ToolId[] = ["lidFlat", "lidCheese", "pad", "box"];
    for (const id of expected) {
      expect(toolEnabled(s, id), id).toBe(true);
    }
  });

  it("ly đã ép thì mọi dụng cụ tắt", () => {
    const s = run(gameWithCup(), { type: "seal" });
    for (const t of TOOLS) expect(toolEnabled(s, t.id), t.id).toBe(false);
  });
});

describe("toolAction", () => {
  it("trả đúng GameAction cho từng dụng cụ, gồm tấm lót và hộp riêng qua quickAdd", () => {
    const s = gameWithCup();
    expect(toolAction(s, "lidFlat")).toEqual({ type: "lid", lid: "bang" });
    expect(toolAction(s, "lidCheese")).toEqual({ type: "lid", lid: "cheese" });
    expect(toolAction(s, "pad")).toMatchObject({
      type: "add",
      item: "tam_lot",
    });
    expect(toolAction(s, "box")).toMatchObject({
      type: "add",
      item: "hop_topping",
    });
  });
});

describe("orderAlerts", () => {
  it("có khách mới đến chưa nhận đơn, mất đi sau takeOrder", () => {
    let s = freshGame();
    expect(orderAlerts(s)).toEqual([]);

    s = run(s, { type: "tick", ms: 1000 });
    const first = s.customers[0];
    expect(orderAlerts(s)).toEqual([first.id]);

    s = run(s, { type: "takeOrder", customerId: first.id });
    expect(orderAlerts(s)).toEqual([]);

    // Khách thứ hai tới trong lúc khách đầu đang đợi ly.
    s = run(s, { type: "tick", ms: 9000 });
    const second = s.customers.find((k) => k.state === "ordering")!;
    expect(orderAlerts(s)).toEqual([second.id]);
  });
});
