import { describe, expect, it } from "vitest";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import { itemsAt } from "../play/zones/logic";
import { COUNTER_Y, CUP_STAND_Z } from "./bench";
import {
  COLD_CUP_OFFSET_X,
  COLD_SHAPE_SIZE,
  coldLayout,
  type ColdShape,
  type ColdSlot,
} from "./cold";
import { ZONE_X } from "./rig";

const EXPECTED_SHAPES: Partial<Record<IngredientId, ColdShape>> = {
  hat_sen: "tray",
  mut_nho: "tray",
  pudding_pho_mai: "tray",
  tep_cam: "tray",
  ca_phe: "bigJug",
  sua_tuoi: "handleJug",
  sua_dac: "can",
  cot_nho: "bottle",
  chanh_day: "jar",
  nuoc_cam: "jar",
  kem_cheese: "steel",
  khoai_mon: "box",
  pudding_suong_sao: "smallBox",
  lat_chanh: "smallBox",
  kem_vani: "tub",
};

describe("coldLayout", () => {
  it("chứa đúng tập nguyên liệu tu_lanh và tu_dong, mỗi món một lần và đúng station", () => {
    const layout = coldLayout();
    const expected = new Set<IngredientId>([
      ...itemsAt("tu_lanh"),
      ...itemsAt("tu_dong"),
    ]);

    expect(layout.items).toHaveLength(expected.size);

    const seen = new Set<IngredientId>();
    for (const slot of layout.items) {
      expect(seen.has(slot.item)).toBe(false);
      seen.add(slot.item);
      expect(expected.has(slot.item)).toBe(true);
      expect(slot.station).toBe(INGREDIENTS[slot.item].station);
    }

    expect(seen).toEqual(expected);
  });

  it("đặt mọi món tu_lanh gọn trong lòng tủ, đúng cao độ kệ và dưới kệ trên hoặc trần", () => {
    const layout = coldLayout();
    const { fridge } = layout;
    const fridgeItems = layout.items.filter(
      (slot) => slot.station === "tu_lanh"
    );

    expect(fridgeItems.length).toBeGreaterThan(0);
    expect(fridge.shelfY).toEqual([0.55, 0.9, 1.25]);

    for (const slot of fridgeItems) {
      expect(Number.isInteger(slot.shelf)).toBe(true);
      expect(slot.shelf).toBeGreaterThanOrEqual(0);
      expect(slot.shelf).toBeLessThan(fridge.shelfY.length);

      expect(slot.x - slot.w / 2).toBeGreaterThanOrEqual(fridge.inner.x0);
      expect(slot.x + slot.w / 2).toBeLessThanOrEqual(fridge.inner.x1);
      expect(slot.z - slot.d / 2).toBeGreaterThanOrEqual(fridge.inner.z0);
      expect(slot.z + slot.d / 2).toBeLessThanOrEqual(fridge.inner.z1);

      const shelfY = fridge.shelfY[slot.shelf]!;
      expect(slot.y).toBeCloseTo(shelfY, 10);

      const ceiling =
        slot.shelf < fridge.shelfY.length - 1
          ? fridge.shelfY[slot.shelf + 1]!
          : fridge.innerTop;
      expect(slot.y + slot.h).toBeLessThanOrEqual(ceiling);
    }
  });

  it("không để hai món cùng kệ trong tủ lạnh chồng nhau theo trục x", () => {
    const layout = coldLayout();
    const byShelf = new Map<number, ColdSlot[]>();

    for (const slot of layout.items) {
      if (slot.station !== "tu_lanh") continue;
      const list = byShelf.get(slot.shelf) ?? [];
      list.push(slot);
      byShelf.set(slot.shelf, list);
    }

    for (const slots of byShelf.values()) {
      const sorted = [...slots].sort((a, b) => a.x - b.x);
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1]!;
        const curr = sorted[i]!;
        expect(prev.x + prev.w / 2).toBeLessThanOrEqual(curr.x - curr.w / 2);
      }
    }
  });

  it("đặt kem_vani nằm gọn trong lòng tủ đông (trừ vách) và thấp hơn chiều cao tủ", () => {
    const layout = coldLayout();
    const { freezer } = layout;
    const kemVani = layout.items.find((slot) => slot.item === "kem_vani");

    expect(kemVani).toBeDefined();
    if (!kemVani) return;

    expect(kemVani.station).toBe("tu_dong");
    expect(kemVani.shelf).toBe(-1);

    const innerX0 = freezer.x - freezer.width / 2 + freezer.wall;
    const innerX1 = freezer.x + freezer.width / 2 - freezer.wall;
    const innerZ0 = freezer.z - freezer.depth / 2 + freezer.wall;
    // Gờ trước (chỗ ly đứng) là khối đặc: lòng tủ dừng ở mép sau của gờ.
    const innerZ1 =
      freezer.z + freezer.depth / 2 - freezer.ledgeDepth - freezer.wall;

    expect(kemVani.x - kemVani.w / 2).toBeGreaterThanOrEqual(innerX0);
    expect(kemVani.x + kemVani.w / 2).toBeLessThanOrEqual(innerX1);
    expect(kemVani.z - kemVani.d / 2).toBeGreaterThanOrEqual(innerZ0);
    expect(kemVani.z + kemVani.d / 2).toBeLessThanOrEqual(innerZ1);
    expect(kemVani.y).toBeCloseTo(freezer.floorY, 10);
    expect(kemVani.y + kemVani.h).toBeLessThanOrEqual(freezer.height);
  });

  it("gán đúng shape và kích thước w×h×d theo spec cho từng món", () => {
    const layout = coldLayout();
    const byItem = new Map<IngredientId, ColdSlot>(
      layout.items.map((slot) => [slot.item, slot])
    );

    for (const [item, shape] of Object.entries(EXPECTED_SHAPES) as Array<
      [IngredientId, ColdShape]
    >) {
      const slot = byItem.get(item);
      expect(slot).toBeDefined();
      if (!slot) continue;
      expect(slot.shape).toBe(shape);

      const size = COLD_SHAPE_SIZE[shape];
      expect(slot.w).toBe(size.w);
      expect(slot.h).toBe(size.h);
      expect(slot.d).toBe(size.d);
    }
  });

  it("tủ lạnh bên trái tủ đông, không chồng; gờ trước tủ đông đỡ được đáy ly ở khu 0", () => {
    const { freezer, fridge } = coldLayout();

    expect(fridge.x + fridge.width / 2).toBeLessThan(
      freezer.x - freezer.width / 2
    );
    expect(freezer.height).toBe(COUNTER_Y);

    // Ly khu 0 đứng ở x = ZONE_X[0] + COLD_CUP_OFFSET_X, z = CUP_STAND_Z; đáy ly bán kính 0.13 (L).
    const cupX = ZONE_X[0] + COLD_CUP_OFFSET_X;
    const ledgeZ0 = freezer.z + freezer.depth / 2 - freezer.ledgeDepth;
    const ledgeZ1 = freezer.z + freezer.depth / 2;
    expect(cupX - 0.13).toBeGreaterThanOrEqual(freezer.x - freezer.width / 2);
    expect(cupX + 0.13).toBeLessThanOrEqual(freezer.x + freezer.width / 2);
    expect(CUP_STAND_Z - 0.13).toBeGreaterThanOrEqual(ledgeZ0);
    expect(CUP_STAND_Z + 0.13).toBeLessThanOrEqual(ledgeZ1);
  });

  it("vùng chạm mỗi món phủ cả món và không chồng vùng chạm món khác cùng kệ", () => {
    const layout = coldLayout();
    for (const slot of layout.items) {
      expect(slot.hit.w).toBeGreaterThanOrEqual(slot.w);
      expect(slot.hit.h).toBeGreaterThanOrEqual(slot.h);
      expect(slot.hit.d).toBeGreaterThanOrEqual(slot.d);
    }
    const fridgeSlots = layout.items.filter((x) => x.station === "tu_lanh");
    for (const a of fridgeSlots) {
      for (const b of fridgeSlots) {
        if (a === b || a.shelf !== b.shelf) continue;
        const gap = Math.abs(a.x - b.x) - (a.hit.w + b.hit.w) / 2;
        expect(gap).toBeGreaterThanOrEqual(-1e-9);
      }
      const next = layout.fridge.shelfY[a.shelf + 1] ?? layout.fridge.innerTop;
      expect(a.y + a.hit.h).toBeLessThanOrEqual(next);
    }
  });
});
