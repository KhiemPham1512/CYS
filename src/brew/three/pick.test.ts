import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  type IngredientId,
} from "../../recipes/ingredients";
import { DIFFICULTY } from "../engine/config";
import { createGame, reduce } from "../engine/game";
import type { Difficulty, GameState } from "../engine/types";
import { itemsAt } from "../play/zones/logic";
import { isTargetOpen, pickAction } from "./pick";

function makeState(difficulty: Difficulty): GameState {
  return createGame({
    config: DIFFICULTY[difficulty],
    recipes: FIXTURE_RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["meo1", "cho1"], special: ["sao1"] },
    seed: 2026,
  });
}

describe("pickAction", () => {
  it("khay ở Dễ không có action cửa, có panel đúng key/title/items", () => {
    const s = makeState("de");
    const r0 = pickAction(
      { kind: "tray", index: 0 },
      s,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(r0.actions).toEqual([]);
    expect(r0.needTem).toBeUndefined();
    expect(r0.panel).toMatchObject({
      key: "khay0",
      title: INGREDIENTS.thach_dua.name,
      items: ["thach_dua"],
    });

    // Ô 6 là đào miếng: gồm cả nước đào trong lon (slotItems).
    const r6 = pickAction(
      { kind: "tray", index: 6 },
      s,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(r6.actions).toEqual([]);
    expect(r6.panel).toMatchObject({
      key: "khay6",
      title: INGREDIENTS.dao_mieng.name,
      items: ["dao_mieng", "nuoc_dao"],
    });
  });

  it("khay ở Khó dùng toppingLayout truyền vào", () => {
    const customLayout: IngredientId[] = [
      "hat_e",
      ...DEFAULT_TOPPING_LAYOUT.slice(1),
    ];
    const s = makeState("kho");
    const r = pickAction({ kind: "tray", index: 0 }, s, customLayout);
    expect(r.panel).toMatchObject({
      key: "khay0",
      title: INGREDIENTS.hat_e.name,
      items: ["hat_e"],
      door: "nap_khay_0",
    });
  });

  it("khay ở Khó: cửa đóng → action door open, cửa đã mở → không action", () => {
    const closed = makeState("kho");
    const rClosed = pickAction(
      { kind: "tray", index: 2 },
      closed,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(rClosed.actions).toEqual([
      { type: "door", door: "nap_khay_2", open: true },
    ]);
    expect(rClosed.panel).toMatchObject({
      key: "khay2",
      title: INGREDIENTS.thach_q.name,
      items: ["thach_q"],
      door: "nap_khay_2",
    });

    const opened = reduce(closed, {
      type: "door",
      door: "nap_khay_2",
      open: true,
    });
    const rOpened = pickAction(
      { kind: "tray", index: 2 },
      opened,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(rOpened.actions).toEqual([]);
    expect(rOpened.panel).toMatchObject({
      key: "khay2",
      door: "nap_khay_2",
    });
  });

  it("station ngan_sot và thung_da đúng cửa, tên và danh sách nguyên liệu", () => {
    const de = makeState("de");
    const rSotDe = pickAction(
      { kind: "station", station: "ngan_sot" },
      de,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(rSotDe.actions).toEqual([]);
    expect(rSotDe.panel).toMatchObject({
      key: "ngan_sot",
      title: "Ngăn sốt",
      items: itemsAt("ngan_sot"),
      door: "cua_ngan_sot",
    });

    const kho = makeState("kho");
    const rSotKho = pickAction(
      { kind: "station", station: "ngan_sot" },
      kho,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(rSotKho.actions).toEqual([
      { type: "door", door: "cua_ngan_sot", open: true },
    ]);

    const rDaKho = pickAction(
      { kind: "station", station: "thung_da" },
      kho,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(rDaKho.actions).toEqual([
      { type: "door", door: "cua_tu_da", open: true },
    ]);
    expect(rDaKho.panel).toMatchObject({
      key: "thung_da",
      title: "Ngăn đá",
      items: ["da"],
      door: "cua_tu_da",
    });

    const daOpened = reduce(kho, {
      type: "door",
      door: "cua_tu_da",
      open: true,
    });
    expect(
      pickAction(
        { kind: "station", station: "thung_da" },
        daOpened,
        DEFAULT_TOPPING_LAYOUT
      ).actions
    ).toEqual([]);
  });

  it("socola không có cửa và không sinh action door", () => {
    const kho = makeState("kho");
    const r = pickAction({ kind: "socola" }, kho, DEFAULT_TOPPING_LAYOUT);
    expect(r.actions).toEqual([]);
    expect(r.panel).toEqual({
      key: "socola",
      title: INGREDIENTS.sot_socola.name,
      items: ["sot_socola"],
    });
    expect(r.panel?.door).toBeUndefined();
  });

  it("cupStack có tem → takeCup đúng size/orderId; không tem → needTem", () => {
    const s = makeState("de");
    const withTem = pickAction(
      { kind: "cupStack", size: "M" },
      s,
      DEFAULT_TOPPING_LAYOUT,
      "o1"
    );
    expect(withTem).toEqual({
      actions: [{ type: "takeCup", size: "M", orderId: "o1" }],
    });

    const withTemL = pickAction(
      { kind: "cupStack", size: "L" },
      s,
      DEFAULT_TOPPING_LAYOUT,
      "o2"
    );
    expect(withTemL).toEqual({
      actions: [{ type: "takeCup", size: "L", orderId: "o2" }],
    });

    const noTem = pickAction(
      { kind: "cupStack", size: "M" },
      s,
      DEFAULT_TOPPING_LAYOUT
    );
    expect(noTem).toEqual({ actions: [], needTem: true });
  });
});

describe("isTargetOpen", () => {
  it("Dễ mở theo panelKey; cupStack và socola luôn false", () => {
    const de = makeState("de");
    expect(isTargetOpen({ kind: "tray", index: 1 }, de, "khay1")).toBe(true);
    expect(isTargetOpen({ kind: "tray", index: 1 }, de, "khay0")).toBe(false);
    expect(isTargetOpen({ kind: "tray", index: 1 }, de)).toBe(false);

    expect(
      isTargetOpen({ kind: "station", station: "ngan_sot" }, de, "ngan_sot")
    ).toBe(true);
    expect(
      isTargetOpen({ kind: "station", station: "thung_da" }, de, "thung_da")
    ).toBe(true);
    expect(
      isTargetOpen({ kind: "station", station: "thung_da" }, de, "ngan_sot")
    ).toBe(false);

    expect(isTargetOpen({ kind: "socola" }, de, "socola")).toBe(false);
    expect(isTargetOpen({ kind: "cupStack", size: "M" }, de, "M")).toBe(false);
  });

  it("Khó mở theo openDoors (bỏ qua panelKey); cupStack và socola luôn false", () => {
    const kho = makeState("kho");
    expect(isTargetOpen({ kind: "tray", index: 2 }, kho, "khay2")).toBe(false);
    expect(
      isTargetOpen({ kind: "station", station: "ngan_sot" }, kho, "ngan_sot")
    ).toBe(false);
    expect(
      isTargetOpen({ kind: "station", station: "thung_da" }, kho, "thung_da")
    ).toBe(false);

    const openTray = reduce(kho, {
      type: "door",
      door: "nap_khay_2",
      open: true,
    });
    expect(isTargetOpen({ kind: "tray", index: 2 }, openTray)).toBe(true);

    const openSot = reduce(kho, {
      type: "door",
      door: "cua_ngan_sot",
      open: true,
    });
    expect(
      isTargetOpen({ kind: "station", station: "ngan_sot" }, openSot)
    ).toBe(true);

    const openDa = reduce(kho, {
      type: "door",
      door: "cua_tu_da",
      open: true,
    });
    expect(isTargetOpen({ kind: "station", station: "thung_da" }, openDa)).toBe(
      true
    );

    expect(isTargetOpen({ kind: "socola" }, openDa, "socola")).toBe(false);
    expect(isTargetOpen({ kind: "cupStack", size: "L" }, openDa)).toBe(false);
  });
});
