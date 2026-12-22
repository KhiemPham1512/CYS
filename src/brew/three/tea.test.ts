import { describe, expect, it } from "vitest";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import { itemsAt } from "../play/zones/logic";
import { TEA_DOORS } from "../engine/game";
import { COUNTER_Y } from "./bench";
import { TEA_ZONE, ZONE_X } from "./rig";
import { pitcherFill, TEA_CUP_OFFSET_X, TEA_CUP_Z, teaLayout } from "./tea";

describe("teaLayout", () => {
  it("9 thùng trong tủ + bình nước lọc ngoài tủ = đủ món tu_tra", () => {
    const { buckets, water } = teaLayout();
    const all = [...buckets.map((b) => b.item), water.item];
    expect(all).toHaveLength(itemsAt("tu_tra").length);
    expect(new Set(all)).toEqual(new Set<IngredientId>(itemsAt("tu_tra")));
    expect(water.item).toBe("nuoc_loc");
    for (const b of [...buckets, water]) {
      expect(INGREDIENTS[b.item].station).toBe("tu_tra");
    }
  });

  it("thùng nằm đúng nửa tủ của cánh kéo, xếp như quán (trong → ngoài, trái → phải)", () => {
    const { buckets, chest } = teaLayout();
    const mid = chest.x;
    for (const b of buckets) {
      expect(b.door).toBe(TEA_DOORS[b.item]);
      if (b.door === "cua_tu_tra_trai") expect(b.x).toBeLessThan(mid);
      else expect(b.x).toBeGreaterThan(mid);
    }
    const at = (id: IngredientId) => buckets.find((b) => b.item === id)!;
    // Nửa trái: trong 2 thùng to (có đường), ngoài 3 thùng nhỏ (không đường).
    expect(at("hong_tra_co").x).toBeLessThan(at("tra_xanh_co").x);
    expect(at("hong_tra_co").z).toBeLessThan(at("hong_tra_khong").z);
    expect(at("hong_tra_co").r).toBeGreaterThan(at("hong_tra_khong").r);
    expect(at("hong_tra_khong").x).toBeLessThan(at("tra_xanh_khong").x);
    expect(at("tra_xanh_khong").x).toBeLessThan(at("olong_khong").x);
    // Nửa phải 2×2: xí muội, vải thiều / ô long, bí đao.
    expect(at("xi_muoi").x).toBeLessThan(at("vai_thieu").x);
    expect(at("olong_co").x).toBeLessThan(at("bi_dao").x);
    expect(at("xi_muoi").z).toBeLessThan(at("olong_co").z);
  });

  it("thùng gọn trong lòng tủ, miệng thấp hơn cánh kính, không chạm nhau", () => {
    const { buckets, chest } = teaLayout();
    for (const b of buckets) {
      expect(b.x - b.r).toBeGreaterThan(chest.inner.x0);
      expect(b.x + b.r).toBeLessThan(chest.inner.x1);
      expect(b.z - b.r).toBeGreaterThan(chest.inner.z0);
      expect(b.z + b.r).toBeLessThan(chest.inner.z1);
      expect(b.y + b.h).toBeLessThan(chest.glassY[0]);
    }
    for (const a of buckets) {
      for (const b of buckets) {
        if (a === b) continue;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r);
      }
    }
  });

  it("ly, ca trà, máy ép, nước lọc trên quầy bên phải tủ, không đè nhau", () => {
    const { chest, pitcher, sealer, water } = teaLayout();
    const cupX = ZONE_X[TEA_ZONE] + TEA_CUP_OFFSET_X;
    const cupR = 0.175; // miệng ly L
    const chestRight = chest.x + chest.width / 2;
    for (const o of [pitcher, sealer, water]) expect(o.y).toBe(COUNTER_Y);
    expect(cupX - cupR).toBeGreaterThan(chestRight);
    // Ca trà trước mặt ly (vẫn trên quầy); máy ép và nước lọc ở hàng sau, sau lưng ly.
    const { counter } = teaLayout();
    expect(pitcher.z - pitcher.r).toBeGreaterThan(TEA_CUP_Z + cupR);
    expect(pitcher.z + pitcher.r).toBeLessThan(counter.z + counter.depth / 2);
    expect(sealer.z + sealer.d / 2).toBeLessThan(TEA_CUP_Z - cupR + 0.02);
    expect(water.z + water.r).toBeLessThan(TEA_CUP_Z - cupR + 0.02);
    expect(sealer.x + sealer.w / 2).toBeLessThan(water.x - water.r);
  });
});

describe("pitcherFill", () => {
  it("ca trống: 0; cộng ml các lần đong (bỏ bước khuấy), kẹp 1, màu theo món đong sau cùng", () => {
    expect(pitcherFill([])).toEqual({ fill: 0 });
    const got = pitcherFill([
      {
        kind: "pour",
        item: "hong_tra_co",
        amount: { n: 300, unit: "ml" },
        into: "pitcher",
        at: 1,
      },
      { kind: "stir", into: "pitcher", at: 2 },
      {
        kind: "pour",
        item: "nuoc_loc",
        amount: { n: 200, unit: "ml" },
        into: "pitcher",
        at: 3,
      },
    ]);
    expect(got.fill).toBeCloseTo(0.5);
    expect(got.item).toBe("nuoc_loc");
    expect(
      pitcherFill([
        {
          kind: "pour",
          item: "bi_dao",
          amount: { n: 1500, unit: "ml" },
          into: "pitcher",
          at: 1,
        },
      ]).fill
    ).toBe(1);
  });
});
