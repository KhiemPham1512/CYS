import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../../recipes/ingredients";
import { cupLayers, type CupLayers } from "../art/cupLayers";
import { CUP_FULL_MARK, type Cup } from "../engine/types";
import { benchLayout, CUP_SIZE, cupHeight, cupMeshLayers } from "./bench";

function makeCup(size: "M" | "L", done: Cup["done"] = []): Cup {
  return {
    id: "ly-test",
    size,
    orderId: "don-test",
    done,
    pitcher: [],
    sealed: false,
  };
}

describe("benchLayout", () => {
  it("đặt đúng 9 khay theo thứ tự hàng xa-gần, cột trái-phải trong [-0.6, 0.6]", () => {
    const layout = benchLayout();
    expect(layout.trays).toHaveLength(9);

    for (const tray of layout.trays) {
      expect(tray.x).toBeGreaterThanOrEqual(-0.6);
      expect(tray.x).toBeLessThanOrEqual(0.6);
      expect(tray.z).toBeGreaterThanOrEqual(-0.35);
      expect(tray.z).toBeLessThanOrEqual(0.35);
    }

    const first = layout.trays[0]!;
    const last = layout.trays[8]!;
    expect(first.row).toBe(0);
    expect(first.col).toBe(0);
    expect(first.x).toBeLessThan(0);
    expect(first.z).toBeLessThan(0);

    expect(last.row).toBe(2);
    expect(last.col).toBe(2);
    expect(last.x).toBeGreaterThan(0);
    expect(last.z).toBeGreaterThan(0);

    expect(layout.sauceDrawer.x).toBe(-1.05);
    expect(layout.iceBin.x).toBe(1.05);
    expect(layout.shelf.y).toBe(1.35);
    expect(layout.shelf.z).toBe(-0.55);
    expect(layout.cupStacks.M.x).toBe(-0.98);
    expect(layout.cupStacks.L.x).toBe(-0.62);
    expect(layout.socola.x).toBe(0.22);
  });

  it("đặt ca trà trên kệ trên, lọt bề ngang kệ và cách chồng ly, socola tối thiểu 0.2 m", () => {
    const layout = benchLayout();
    const { pitcher, shelf, cupStacks, socola } = layout;

    expect(pitcher).toEqual({
      x: 0.55,
      y: 1.35,
      z: -0.55,
      r: 0.065,
      h: 0.2,
    });
    expect(pitcher.y).toBe(shelf.y);
    expect(pitcher.z).toBe(shelf.z);
    expect(pitcher.x - pitcher.r).toBeGreaterThanOrEqual(
      shelf.x - shelf.width / 2
    );
    expect(pitcher.x + pitcher.r).toBeLessThanOrEqual(
      shelf.x + shelf.width / 2
    );

    const dist = (a: { x: number; y: number; z: number }) =>
      Math.hypot(pitcher.x - a.x, pitcher.y - a.y, pitcher.z - a.z);
    expect(dist(cupStacks.M)).toBeGreaterThanOrEqual(0.2);
    expect(dist(cupStacks.L)).toBeGreaterThanOrEqual(0.2);
    expect(dist(socola)).toBeGreaterThanOrEqual(0.2);
  });

  it("ly đang pha đứng trên mặt kệ, giữa chồng ly và socola, không chạm món bên cạnh", () => {
    const { cupSpot, shelf, cupStacks, socola, pitcher } = benchLayout();
    expect(cupSpot.x).toBe(-0.15);
    expect(cupSpot.y).toBeGreaterThan(shelf.y);
    expect(cupSpot.z).toBe(shelf.z);
    expect(cupSpot.x - cupStacks.L.x).toBeGreaterThanOrEqual(0.35);
    expect(socola.x - cupSpot.x).toBeGreaterThanOrEqual(0.3);
    expect(pitcher.x - cupSpot.x).toBeGreaterThanOrEqual(0.6);
    expect(cupStacks.M.x - 0.15).toBeGreaterThanOrEqual(
      shelf.x - shelf.width / 2
    );
  });

  it("bình nước lọc ở bên phải ngăn trên, cách ca trà, lọt bề ngang kệ", () => {
    const { water, pitcher, shelf } = benchLayout();
    expect(INGREDIENTS.nuoc_loc.station).toBe("ke_dung_cu");
    expect([water.y, water.z]).toEqual([shelf.y, shelf.z]);
    expect(water.x - water.r).toBeGreaterThan(pitcher.x + pitcher.r + 0.1);
    expect(water.x + water.r).toBeLessThanOrEqual(shelf.x + shelf.width / 2);
  });
});

describe("cupHeight & cupMeshLayers", () => {
  it("ly L cao và rộng hơn ly M, cả hai thuôn về đáy", () => {
    const { M, L } = CUP_SIZE;
    expect(L.height).toBeGreaterThan(M.height);
    expect(L.top).toBeGreaterThan(M.top);
    for (const size of [M, L]) expect(size.bottom).toBeLessThan(size.top);
  });

  it("ly trống không có đoạn nào", () => {
    const layers = cupLayers(makeCup("M"));
    expect(cupMeshLayers(layers, "M")).toEqual([]);
  });

  it("xếp các đoạn liền nhau từ đáy, không chồng và không vượt chiều cao ly", () => {
    const cup = makeCup("L", [
      {
        kind: "topping",
        item: "thach_dua",
        amount: { n: 1, unit: "va" },
        at: 1,
      },
      {
        kind: "pour",
        item: "hong_tra_co",
        amount: { n: 250, unit: "ml" },
        into: "cup",
        at: 2,
      },
      {
        kind: "pour",
        item: "nuoc_duong",
        amount: { n: 30, unit: "ml" },
        into: "cup",
        at: 3,
      },
      { kind: "ice", amount: { mark: 700 }, at: 4 },
      { kind: "add", item: "kem_cheese", amount: { n: 1, unit: "va" }, at: 5 },
    ]);
    const segments = cupMeshLayers(cupLayers(cup), "L");
    expect(segments.length).toBeGreaterThanOrEqual(4);
    expect(segments[0]!.y0).toBe(0);

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!;
      expect(seg.y1).toBeGreaterThan(seg.y0);
      if (i > 0) {
        expect(seg.y0).toBeCloseTo(segments[i - 1]!.y1, 10);
      }
    }
    expect(segments[segments.length - 1]!.y1).toBeLessThanOrEqual(
      cupHeight("L")
    );
  });

  it("không vượt chiều cao ly kể cả khi lượng nguyên liệu vượt vạch đầy", () => {
    const overflow: CupLayers = {
      fullMl: CUP_FULL_MARK.M,
      toppings: [{ item: "thach_dua", ml: 500 }],
      liquids: [{ color: "#B5502A", ml: 500 }],
      iceMl: 700,
      extras: ["kem_cheese", "lat_chanh"],
      sealed: false,
    };
    const segments = cupMeshLayers(overflow, "M");
    expect(segments.length).toBeGreaterThan(0);
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i]!.y0).toBeCloseTo(segments[i - 1]!.y1, 10);
    }
    expect(segments[segments.length - 1]!.y1).toBeLessThanOrEqual(
      cupHeight("M")
    );
  });
});
