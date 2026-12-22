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
import {
  glassTapDoor,
  isTargetOpen,
  pickAction,
  pickFromHits,
  targetItem,
} from "./pick";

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

  it("door ở Dễ: actions rỗng, toggle đúng station, không panel", () => {
    const de = makeState("de");
    const rLanh = pickAction({ kind: "door", station: "tu_lanh" }, de);
    expect(rLanh.actions).toEqual([]);
    expect(rLanh.toggle).toBe("tu_lanh");
    expect(rLanh.panel).toBeUndefined();
    expect(rLanh.lift).toBeUndefined();

    const rDong = pickAction({ kind: "door", station: "tu_dong" }, de);
    expect(rDong.actions).toEqual([]);
    expect(rDong.toggle).toBe("tu_dong");
    expect(rDong.panel).toBeUndefined();
    expect(rDong.lift).toBeUndefined();
  });

  it("door ở Khó: cửa đóng → action mở, cửa đã mở → action đóng", () => {
    const kho = makeState("kho");

    const rLanhClosed = pickAction({ kind: "door", station: "tu_lanh" }, kho);
    expect(rLanhClosed.actions).toEqual([
      { type: "door", door: "cua_tu_lanh", open: true },
    ]);
    expect(rLanhClosed.panel).toBeUndefined();
    expect(rLanhClosed.toggle).toBeUndefined();

    const lanhOpened = reduce(kho, {
      type: "door",
      door: "cua_tu_lanh",
      open: true,
    });
    const rLanhOpened = pickAction(
      { kind: "door", station: "tu_lanh" },
      lanhOpened
    );
    expect(rLanhOpened.actions).toEqual([
      { type: "door", door: "cua_tu_lanh", open: false },
    ]);
    expect(rLanhOpened.panel).toBeUndefined();
    expect(rLanhOpened.toggle).toBeUndefined();

    const rDongClosed = pickAction({ kind: "door", station: "tu_dong" }, kho);
    expect(rDongClosed.actions).toEqual([
      { type: "door", door: "cua_tu_dong", open: true },
    ]);
    expect(rDongClosed.panel).toBeUndefined();
    expect(rDongClosed.toggle).toBeUndefined();

    const dongOpened = reduce(kho, {
      type: "door",
      door: "cua_tu_dong",
      open: true,
    });
    const rDongOpened = pickAction(
      { kind: "door", station: "tu_dong" },
      dongOpened
    );
    expect(rDongOpened.actions).toEqual([
      { type: "door", door: "cua_tu_dong", open: false },
    ]);
    expect(rDongOpened.panel).toBeUndefined();
    expect(rDongOpened.toggle).toBeUndefined();
  });

  it("item tu_lanh ở Dễ: actions rỗng, panel 1 món, lift đúng item", () => {
    const de = makeState("de");
    const r = pickAction({ kind: "item", item: "hat_sen" }, de);
    expect(r.actions).toEqual([]);
    expect(r.panel).toEqual({
      key: "mon_hat_sen",
      title: INGREDIENTS.hat_sen.name,
      items: ["hat_sen"],
      door: "cua_tu_lanh",
    });
    expect(r.lift).toBe("hat_sen");
    expect(r.toggle).toBeUndefined();
  });

  it("item tu_lanh ở Khó: cửa đóng → action mở cua_tu_lanh; cửa mở → không action", () => {
    const closed = makeState("kho");
    const rClosed = pickAction({ kind: "item", item: "hat_sen" }, closed);
    expect(rClosed.actions).toEqual([
      { type: "door", door: "cua_tu_lanh", open: true },
    ]);
    expect(rClosed.panel).toEqual({
      key: "mon_hat_sen",
      title: INGREDIENTS.hat_sen.name,
      items: ["hat_sen"],
      door: "cua_tu_lanh",
    });
    expect(rClosed.lift).toBe("hat_sen");

    const opened = reduce(closed, {
      type: "door",
      door: "cua_tu_lanh",
      open: true,
    });
    const rOpened = pickAction({ kind: "item", item: "hat_sen" }, opened);
    expect(rOpened.actions).toEqual([]);
    expect(rOpened.panel).toEqual({
      key: "mon_hat_sen",
      title: INGREDIENTS.hat_sen.name,
      items: ["hat_sen"],
      door: "cua_tu_lanh",
    });
    expect(rOpened.lift).toBe("hat_sen");
  });

  it("item kem_vani có door cua_tu_dong", () => {
    const de = makeState("de");
    const rDe = pickAction({ kind: "item", item: "kem_vani" }, de);
    expect(rDe.actions).toEqual([]);
    expect(rDe.panel).toEqual({
      key: "mon_kem_vani",
      title: INGREDIENTS.kem_vani.name,
      items: ["kem_vani"],
      door: "cua_tu_dong",
    });
    expect(rDe.lift).toBe("kem_vani");

    const kho = makeState("kho");
    const rKho = pickAction({ kind: "item", item: "kem_vani" }, kho);
    expect(rKho.actions).toEqual([
      { type: "door", door: "cua_tu_dong", open: true },
    ]);
    expect(rKho.panel?.door).toBe("cua_tu_dong");
    expect(rKho.lift).toBe("kem_vani");
  });

  it("mọi món itemsAt(tu_lanh) và itemsAt(tu_dong) cho panel 1 món đúng tên", () => {
    const de = makeState("de");
    for (const station of ["tu_lanh", "tu_dong"] as const) {
      const items = itemsAt(station);
      expect(items.length).toBeGreaterThan(0);
      const expectedDoor =
        station === "tu_lanh" ? "cua_tu_lanh" : "cua_tu_dong";
      for (const item of items) {
        const r = pickAction({ kind: "item", item }, de);
        expect(r.actions).toEqual([]);
        expect(r.lift).toBe(item);
        expect(r.panel).toEqual({
          key: `mon_${item}`,
          title: INGREDIENTS[item].name,
          items: [item],
          door: expectedDoor,
        });
      }
    }
  });

  it("thùng tủ trà ở Dễ: trả tea kèm mở cục bộ nửa tủ, không panel/lift; nuoc_loc giữ panel", () => {
    const de = makeState("de");
    const r = pickAction({ kind: "item", item: "hong_tra_co" }, de);
    expect(r.actions).toEqual([]);
    expect(r.tea).toBe("hong_tra_co");
    expect(r.openLocal).toBe("cua_tu_tra_trai");
    expect(r.shut).toBe("cua_tu_tra_phai");
    expect(r.panel).toBeUndefined();
    expect(r.lift).toBeUndefined();

    // Mọi bình trà ở tủ trà đều trả tea và không mở panel.
    for (const item of itemsAt("tu_tra")) {
      if (INGREDIENTS[item].kind !== "tea") continue;
      const res = pickAction({ kind: "item", item }, de);
      expect(res.tea).toBe(item);
      expect(res.panel).toBeUndefined();
      expect(res.lift).toBeUndefined();
    }

    // Nước lọc để ngoài tủ: vẫn mở panel, không tea.
    const w = pickAction({ kind: "item", item: "nuoc_loc" }, de);
    expect(w.openLocal).toBeUndefined();
    expect(w.tea).toBeUndefined();
    expect(w.lift).toBe("nuoc_loc");
    expect(w.panel).toEqual({
      key: "mon_nuoc_loc",
      title: INGREDIENTS.nuoc_loc.name,
      items: ["nuoc_loc"],
    });
  });

  it("thùng tủ trà ở Khó: cánh đóng thì mở cánh này, trả tea và không panel/lift", () => {
    let s = makeState("kho");
    s = reduce(s, { type: "door", door: "cua_tu_tra_trai", open: true });
    const r = pickAction({ kind: "item", item: "bi_dao" }, s);
    expect(r.actions).toEqual([
      { type: "door", door: "cua_tu_tra_phai", open: true },
    ]);
    expect(r.tea).toBe("bi_dao");
    expect(r.openLocal).toBeUndefined();
    expect(r.shut).toBeUndefined();
    expect(r.panel).toBeUndefined();
    expect(r.lift).toBeUndefined();

    // Cánh đã mở: không gửi action cửa, vẫn trả tea và không panel/lift.
    const rOpen = pickAction({ kind: "item", item: "hong_tra_khong" }, s);
    expect(rOpen.actions).toEqual([]);
    expect(rOpen.tea).toBe("hong_tra_khong");
    expect(rOpen.panel).toBeUndefined();
    expect(rOpen.lift).toBeUndefined();

    // Nước lọc ở Khó vẫn mở panel như cũ.
    const w = pickAction({ kind: "item", item: "nuoc_loc" }, s);
    expect(w.actions).toEqual([]);
    expect(w.tea).toBeUndefined();
    expect(w.lift).toBe("nuoc_loc");
    expect(w.panel).toEqual({
      key: "mon_nuoc_loc",
      title: INGREDIENTS.nuoc_loc.name,
      items: ["nuoc_loc"],
    });
  });

  it("chạm cánh kính tủ trà: Dễ đổi cục bộ (khép cánh kia), Khó mở/đóng qua lõi", () => {
    const de = pickAction(
      { kind: "teaDoor", door: "cua_tu_tra_phai" },
      makeState("de")
    );
    expect(de).toEqual({
      actions: [],
      toggle: "cua_tu_tra_phai",
      shut: "cua_tu_tra_trai",
    });

    let s = makeState("kho");
    expect(
      pickAction({ kind: "teaDoor", door: "cua_tu_tra_phai" }, s).actions
    ).toEqual([{ type: "door", door: "cua_tu_tra_phai", open: true }]);
    s = reduce(s, { type: "door", door: "cua_tu_tra_phai", open: true });
    expect(
      pickAction({ kind: "teaDoor", door: "cua_tu_tra_phai" }, s).actions
    ).toEqual([{ type: "door", door: "cua_tu_tra_phai", open: false }]);
    expect(
      pickAction({ kind: "teaDoor", door: "cua_tu_tra_trai" }, s).actions
    ).toEqual([{ type: "door", door: "cua_tu_tra_trai", open: true }]);
  });

  it("ca trà trả pitcher: true không panel ở Dễ và Khó; máy ép gửi action ép ly", () => {
    for (const diff of ["de", "kho"] as const) {
      const r = pickAction({ kind: "pitcher" }, makeState(diff));
      expect(r).toEqual({ actions: [], pitcher: true });
      expect(r.panel).toBeUndefined();
    }
    expect(pickAction({ kind: "sealer" }, makeState("de"))).toEqual({
      actions: [{ type: "seal" }],
    });
  });
});

describe("isTargetOpen", () => {
  it("cánh kính tủ trà: Dễ theo localOpen, Khó theo openDoors", () => {
    const t = { kind: "teaDoor", door: "cua_tu_tra_trai" } as const;
    const de = makeState("de");
    expect(isTargetOpen(t, de, undefined, new Set(["cua_tu_tra_trai"]))).toBe(
      true
    );
    expect(isTargetOpen(t, de, undefined, new Set())).toBe(false);
    let kho = makeState("kho");
    expect(isTargetOpen(t, kho)).toBe(false);
    kho = reduce(kho, { type: "door", door: "cua_tu_tra_trai", open: true });
    expect(isTargetOpen(t, kho)).toBe(true);
  });

  it("ca trà và máy ép không có cửa: luôn false", () => {
    const kho = makeState("kho");
    expect(isTargetOpen({ kind: "pitcher" }, kho)).toBe(false);
    expect(isTargetOpen({ kind: "pitcher" }, makeState("de"))).toBe(false);
    expect(isTargetOpen({ kind: "sealer" }, kho)).toBe(false);
  });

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

  it("door theo localOpen ở Dễ, theo openDoors ở Khó; item luôn false", () => {
    const de = makeState("de");
    expect(isTargetOpen({ kind: "door", station: "tu_lanh" }, de)).toBe(false);
    expect(isTargetOpen({ kind: "door", station: "tu_dong" }, de)).toBe(false);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_lanh" },
        de,
        undefined,
        new Set()
      )
    ).toBe(false);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_lanh" },
        de,
        undefined,
        new Set(["tu_lanh"])
      )
    ).toBe(true);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_dong" },
        de,
        undefined,
        new Set(["tu_lanh"])
      )
    ).toBe(false);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_dong" },
        de,
        "mon_kem_vani",
        new Set(["tu_dong"])
      )
    ).toBe(true);
    expect(
      isTargetOpen(
        { kind: "item", item: "hat_sen" },
        de,
        "mon_hat_sen",
        new Set(["tu_lanh"])
      )
    ).toBe(false);
    expect(
      isTargetOpen(
        { kind: "item", item: "kem_vani" },
        de,
        "mon_kem_vani",
        new Set(["tu_dong"])
      )
    ).toBe(false);

    const kho = makeState("kho");
    const localBoth = new Set(["tu_lanh", "tu_dong"]);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_lanh" },
        kho,
        undefined,
        localBoth
      )
    ).toBe(false);
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_dong" },
        kho,
        undefined,
        localBoth
      )
    ).toBe(false);

    const openLanh = reduce(kho, {
      type: "door",
      door: "cua_tu_lanh",
      open: true,
    });
    expect(isTargetOpen({ kind: "door", station: "tu_lanh" }, openLanh)).toBe(
      true
    );
    expect(
      isTargetOpen(
        { kind: "door", station: "tu_dong" },
        openLanh,
        undefined,
        localBoth
      )
    ).toBe(false);

    const openDong = reduce(kho, {
      type: "door",
      door: "cua_tu_dong",
      open: true,
    });
    expect(isTargetOpen({ kind: "door", station: "tu_dong" }, openDong)).toBe(
      true
    );

    expect(
      isTargetOpen(
        { kind: "item", item: "hat_sen" },
        openLanh,
        "mon_hat_sen",
        localBoth
      )
    ).toBe(false);
    expect(
      isTargetOpen(
        { kind: "item", item: "kem_vani" },
        openDong,
        "mon_kem_vani",
        localBoth
      )
    ).toBe(false);
  });
});

describe("pickFromHits", () => {
  type Node = Parameters<typeof pickFromHits>[0][number];
  const node = (userData: Node["userData"], parent: Node | null = null) =>
    ({ userData, parent }) as Node;
  const kem = { kind: "item", item: "kem_vani" } as const;

  it("lấy vật đầu tiên có pick, đi ngược lên cha; vật không pick thì tia đi xuyên", () => {
    const group = node({ pick: kem });
    expect(pickFromHits([node({}, group)])).toEqual(kem);
    expect(pickFromHits([node({}), node({ pick: kem })])).toEqual(kem);
    expect(pickFromHits([node({})])).toBeUndefined();
  });

  it("vỏ tủ đặc (block) chặn tia: chạm gờ tủ đông khi nắp đóng không trúng hộp kem phía sau", () => {
    const shell = node({ block: true });
    expect(
      pickFromHits([node({}, shell), node({ pick: kem })])
    ).toBeUndefined();
  });
});

describe("glassTapDoor", () => {
  it("hai cánh đóng: chạm cánh nào là cánh đó; đang có cánh mở: chạm kính là khép cánh đang mở", () => {
    const none = () => false;
    expect(glassTapDoor("cua_tu_tra_trai", none)).toBe("cua_tu_tra_trai");
    expect(glassTapDoor("cua_tu_tra_phai", none)).toBe("cua_tu_tra_phai");
    // Cánh trái mở đã trượt chồng lên cánh phải: chạm vào chồng kính đó là khép cánh trái.
    const leftOpen = (d: string) => d === "cua_tu_tra_trai";
    expect(glassTapDoor("cua_tu_tra_phai", leftOpen)).toBe("cua_tu_tra_trai");
  });
});

describe("targetItem", () => {
  it("trả đúng nguyên liệu cho item, tray (kể cả fallback), socola", () => {
    expect(targetItem({ kind: "item", item: "hat_sen" })).toBe("hat_sen");
    expect(targetItem({ kind: "item", item: "hong_tra_co" })).toBe(
      "hong_tra_co"
    );
    expect(targetItem({ kind: "item", item: "nuoc_loc" })).toBe("nuoc_loc");

    expect(targetItem({ kind: "tray", index: 0 })).toBe("thach_dua");
    expect(targetItem({ kind: "tray", index: 6 })).toBe("dao_mieng");

    const custom: IngredientId[] = [
      "hat_e",
      ...DEFAULT_TOPPING_LAYOUT.slice(1),
    ];
    expect(targetItem({ kind: "tray", index: 0 }, custom)).toBe("hat_e");
    // Bố cục thiếu phần tử phải rơi về DEFAULT_TOPPING_LAYOUT tại cùng chỉ số.
    expect(targetItem({ kind: "tray", index: 3 }, ["hat_e"])).toBe(
      DEFAULT_TOPPING_LAYOUT[3]
    );
    expect(targetItem({ kind: "tray", index: 99 })).toBeUndefined();

    expect(targetItem({ kind: "socola" })).toBe("sot_socola");
  });

  it("các target không gắn 1 nguyên liệu cụ thể trả undefined", () => {
    expect(
      targetItem({ kind: "station", station: "ngan_sot" })
    ).toBeUndefined();
    expect(
      targetItem({ kind: "station", station: "thung_da" })
    ).toBeUndefined();
    expect(targetItem({ kind: "cupStack", size: "M" })).toBeUndefined();
    expect(targetItem({ kind: "door", station: "tu_lanh" })).toBeUndefined();
    expect(
      targetItem({ kind: "teaDoor", door: "cua_tu_tra_trai" })
    ).toBeUndefined();
    expect(targetItem({ kind: "pitcher" })).toBeUndefined();
    expect(targetItem({ kind: "sealer" })).toBeUndefined();
  });
});
