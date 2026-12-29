import { Mesh, Raycaster, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { CupSegment } from "./bench";
import {
  cupContents,
  cupIceGeometry,
  cupToppingGeometry,
  iceBinWalls,
  iceGeometry,
  liquidGeometry,
  PAN_FLOOR,
  panGeometry,
  toppingGeometry,
} from "./pieces";

const box = (g: BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};
const triangles = (g: BufferGeometry) => g.getAttribute("position").count / 3;
const radius = (y: number) => 0.1 + y * 0.1;
const widest = (g: BufferGeometry) => {
  const p = g.getAttribute("position");
  let over = -Infinity;
  for (let i = 0; i < p.count; i++)
    over = Math.max(over, Math.hypot(p.getX(i), p.getZ(i)) - radius(p.getY(i)));
  return over;
};

describe("toppingGeometry", () => {
  const items = [
    "tc_ngu_sac",
    "thach_dua",
    "hat_e",
    "dao_mieng",
    "aiyu",
    "mut_nho",
  ] as const;

  it.each(items)("%s nằm gọn trong lòng khay, không đội nắp", (item) => {
    const b = box(toppingGeometry(item, 0.29, 0.16));
    expect(b.min.x).toBeGreaterThanOrEqual(-0.146);
    expect(b.max.x).toBeLessThanOrEqual(0.146);
    expect(b.min.z).toBeGreaterThanOrEqual(-0.081);
    expect(b.max.z).toBeLessThanOrEqual(0.081);
    expect(b.max.y).toBeLessThanOrEqual(0.027);
  });

  it("mỗi khay dưới 6.000 tam giác để máy yếu chạy nổi", () => {
    for (const item of items)
      expect(triangles(toppingGeometry(item, 0.29, 0.16))).toBeLessThan(6000);
  });

  it("nồi tròn: topping xếp theo hình tròn, không lòi góc", () => {
    const p = toppingGeometry("tc_duong_den", 0.34, 0.34, true).getAttribute(
      "position"
    );
    let far = 0;
    for (let i = 0; i < p.count; i++)
      far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i)));
    expect(far).toBeLessThanOrEqual(0.171);
    expect(far).toBeGreaterThan(0.15);
  });

  it("dùng lại lưới đã dựng cho cùng món, cùng cỡ", () => {
    expect(toppingGeometry("aiyu", 0.2, 0.1)).toBe(
      toppingGeometry("aiyu", 0.2, 0.1)
    );
  });

  it("trân châu ngũ sắc có nhiều màu, trân châu 3Q thì không", () => {
    const hues = (item: "tc_ngu_sac" | "tc_3q") => {
      const c = toppingGeometry(item, 0.29, 0.16).getAttribute("color");
      const seen = new Set<number>();
      for (let i = 0; i < c.count; i++) {
        const [r, g, b] = [c.getX(i), c.getY(i), c.getZ(i)];
        const top = Math.max(r, g, b);
        if (top - Math.min(r, g, b) > 0.35)
          seen.add([r, g, b].findIndex((v) => v === top));
      }
      return seen.size;
    };
    expect(hues("tc_ngu_sac")).toBe(3);
    expect(hues("tc_3q")).toBe(0);
  });
});

describe("trong ly", () => {
  it("topping và đá nằm trong thành ly, đúng khoảng cao", () => {
    for (const g of [
      cupToppingGeometry("tc_duong_den", 0, 0.05, radius),
      cupIceGeometry(0.05, 0.2, radius),
    ])
      expect(widest(g)).toBeLessThanOrEqual(0.001);
    const ice = box(cupIceGeometry(0.05, 0.2, radius));
    expect(ice.min.y).toBeGreaterThanOrEqual(0.049);
    expect(ice.max.y).toBeLessThanOrEqual(0.221);
  });

  it("lớp mỏng hơn một viên vẫn không thủng đáy ly", () => {
    const b = box(cupToppingGeometry("thach_dua", 0, 0.008, radius));
    expect(b.min.y).toBeGreaterThanOrEqual(-0.0001);
    expect(b.max.y).toBeGreaterThan(0);
  });

  it("nước: phủ từ đáy lớp đầu tới mặt lớp cuối, chuyển màu dần ở chỗ giáp", () => {
    const g = liquidGeometry(
      [
        { y0: 0.02, y1: 0.12, color: "#FFFFFF" },
        { y0: 0.12, y1: 0.22, color: "#000000" },
      ],
      radius
    );
    const b = box(g);
    expect(b.min.y).toBeCloseTo(0.02);
    expect(b.max.y).toBeCloseTo(0.22);
    const p = g.getAttribute("position");
    const c = g.getAttribute("color");
    const mid = [];
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getY(i) - 0.12) < 1e-4) mid.push(c.getX(i));
    expect(mid.length).toBeGreaterThan(0);
    for (const v of mid) {
      expect(v).toBeGreaterThan(0.2);
      expect(v).toBeLessThan(0.8);
    }
  });
});

describe("khay và thùng đá", () => {
  it("khay inox: thành bao quanh, đáy thấp hơn miệng", () => {
    const b = box(panGeometry(0.32, 0.12, 0.19));
    expect(b.max.y).toBeCloseTo(0);
    expect(b.min.y).toBeCloseTo(-0.12);
    expect(b.max.x).toBeCloseTo(0.16);
    expect(b.max.z).toBeCloseTo(0.095);
  });

  it("nhìn từ trên xuống thấy lòng khay, lòng thùng đá (không bị bịt)", () => {
    const depthAt = (g: BufferGeometry, x: number) => {
      const down = new Raycaster(new Vector3(x, 1, 0), new Vector3(0, -1, 0));
      return down.intersectObject(new Mesh(g))[0].point.y;
    };
    const pan = panGeometry(0.32, 0.12, 0.19);
    expect(depthAt(pan, 0)).toBeCloseTo(PAN_FLOOR);
    expect(depthAt(pan, 0.14)).toBeCloseTo(PAN_FLOOR);
    expect(depthAt(pan, 0.153)).toBeCloseTo(0);
    expect(depthAt(iceBinWalls(), 0)).toBeCloseTo(0.05);
    expect(depthAt(iceBinWalls(), 0.195)).toBeCloseTo(0.1);
  });

  it("đá trong thùng không nhô quá miệng thùng", () => {
    const b = box(iceGeometry(0.35, 0.35));
    expect(b.max.x).toBeLessThanOrEqual(0.176);
    expect(b.max.z).toBeLessThanOrEqual(0.176);
    expect(b.max.y).toBeLessThanOrEqual(0.05);
  });
});

describe("cupContents", () => {
  const cup = { bottom: 0.13, top: 0.175, height: 0.5 };
  const tea = (y1: number): CupSegment => ({
    y0: 0,
    y1,
    color: "#C1440E",
    kind: "liquid",
  });
  const cheese: CupSegment = {
    y0: 0.3,
    y1: 0.33,
    color: "#FFF4D6",
    kind: "extra",
  };
  const floating = (parts: ReturnType<typeof cupContents>) =>
    parts.filter((c) => c.key === "da-noi");
  const topOf = (g: BufferGeometry) => {
    g.computeBoundingBox();
    return g.boundingBox!.max.y;
  };

  it("ly không đá thì không có đá nổi", () => {
    expect(floating(cupContents([tea(0.3)], cup, false))).toHaveLength(0);
  });

  it("nước ngập đá thì đá nổi trên mặt nước", () => {
    const [ice] = floating(cupContents([tea(0.3)], cup, true));
    expect(topOf(ice.geometry)).toBeGreaterThan(0.3);
  });

  it("thêm kem lên trên nước, đá nổi vẫn còn", () => {
    expect(floating(cupContents([tea(0.3), cheese], cup, true))).toHaveLength(
      1
    );
  });

  it("đá đã nhô khỏi nước thì không vẽ thêm đá nổi", () => {
    const ice: CupSegment = { y0: 0.3, y1: 0.4, color: "#fff", kind: "ice" };
    expect(floating(cupContents([tea(0.3), ice], cup, true))).toHaveLength(0);
  });

  it("ly đầy nước, đá không chọc qua miệng ly", () => {
    const [ice] = floating(cupContents([tea(cup.height)], cup, true));
    expect(topOf(ice.geometry)).toBeLessThanOrEqual(cup.height + 1e-6);
  });
});
