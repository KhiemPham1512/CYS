import { describe, expect, it } from "vitest";
import { benchLayout, COUNTER_Y } from "./bench";
import { coldLayout } from "./cold";
import {
  benchShadows,
  brickPixels,
  coldShadows,
  cupShell,
  cupStackGeometry,
  pearlShadows,
  roomPixels,
  shadowGeometry,
  shadowPixels,
  stonePixels,
  teaShadows,
} from "./look";
import { pearlLayout } from "./pearl";
import { teaLayout } from "./tea";

const pixel = (data: Uint8Array, width: number, x: number, y: number) => [
  ...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4),
];

describe("shadowPixels", () => {
  const { data, width, height } = shadowPixels();

  it("đậm ở giữa và tắt hẳn ở mép của cả hai ô (tròn, vuông)", () => {
    const half = width / 2;
    for (const x0 of [0, half]) {
      const alpha = (x: number, y: number) => pixel(data, width, x0 + x, y)[3];
      expect(alpha(half / 2, height / 2)).toBeGreaterThan(200);
      for (let i = 0; i < half; i++) {
        expect(alpha(i, 0)).toBe(0);
        expect(alpha(i, height - 1)).toBe(0);
        expect(alpha(0, i)).toBe(0);
        expect(alpha(half - 1, i)).toBe(0);
      }
    }
  });
});

describe("shadowGeometry", () => {
  it("gộp mọi bóng vào một lưới nằm ngang, đúng chỗ và đúng cỡ", () => {
    const g = shadowGeometry([
      { x: 1, y: 0.9, z: 0, w: 0.4, d: 0.2 },
      { x: -1, y: 0.5, z: 2, w: 0.2, d: 0.2, round: true },
    ]);
    expect(g.getAttribute("position").count).toBe(8);
    expect(g.getIndex()?.count).toBe(12);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.x).toBeCloseTo(-1.1);
    expect(g.boundingBox!.max.x).toBeCloseTo(1.2);
    expect(g.boundingBox!.min.z).toBeCloseTo(-0.1);
    expect(g.boundingBox!.max.z).toBeCloseTo(2.1);
    const normal = g.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBe(1);
  });

  it("mặt tam giác quay lên trên để nhìn thấy từ camera", () => {
    const g = shadowGeometry([{ x: 0, y: 0, z: 0, w: 2, d: 2 }]);
    const p = g.getAttribute("position");
    const [a, b, c] = [0, 1, 2].map((i) => g.getIndex()!.getX(i));
    const [ux, uz] = [p.getX(b) - p.getX(a), p.getZ(b) - p.getZ(a)];
    const [vx, vz] = [p.getX(c) - p.getX(a), p.getZ(c) - p.getZ(a)];
    expect(uz * vx - ux * vz).toBeGreaterThan(0);
  });
});

describe("ly nhựa", () => {
  it("vỏ ly đứng trên đáy, miệng có viền loe ra ngoài thành ly", () => {
    const g = cupShell(0.1, 0.07, 0.3);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0);
    expect(g.boundingBox!.max.y).toBeCloseTo(0.3);
    expect(g.boundingBox!.max.x).toBeGreaterThan(0.1);
  });

  it("chồng ly gộp thành một lưới, mỗi ly nhô lên một nấc", () => {
    const one = cupShell(0.1, 0.07, 0.3, 16).getAttribute("position").count;
    const g = cupStackGeometry(0.1, 0.07, 0.3, 0.02, 4);
    expect(g.getAttribute("position").count).toBe(one * 4);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(0.36);
  });
});

describe("chỗ đặt bóng theo bố cục từng khu", () => {
  const under = (
    spots: ReturnType<typeof benchShadows>,
    at: { x: number; z: number },
    y: number
  ) =>
    spots.some(
      (s) =>
        Math.abs(s.x - at.x) < 0.03 &&
        Math.abs(s.z - at.z) < 0.03 &&
        s.y > y &&
        s.y < y + 0.02
    );

  it("Bàn đá: vật trên kệ, thùng đá và cúp đong", () => {
    const l = benchLayout();
    const spots = benchShadows(l);
    const board = l.shelf.y + 0.015;
    for (const v of [
      l.cupStacks.M,
      l.cupStacks.L,
      l.socola,
      l.pitcher,
      l.water,
    ])
      expect(under(spots, v, board)).toBe(true);
    expect(under(spots, l.iceBin, COUNTER_Y)).toBe(true);
  });

  it("Tủ lạnh: mỗi món trên kệ; tủ trà: máy ép và ca trà; bàn trân châu: mỗi nồi, khay, ca", () => {
    const cold = coldLayout();
    for (const it of cold.items.filter((i) => i.station === "tu_lanh"))
      expect(under(coldShadows(cold), it, it.y)).toBe(true);
    const tea = teaLayout();
    for (const v of [tea.sealer, tea.pitcher])
      expect(under(teaShadows(tea), v, COUNTER_Y)).toBe(true);
    const pearl = pearlLayout();
    for (const v of [...pearl.slots, ...pearl.ladles])
      expect(under(pearlShadows(pearl), v, COUNTER_Y)).toBe(true);
  });
});

describe("họa tiết lặp", () => {
  it("gạch tường: có mạch sáng hơn mặt gạch, đục hoàn toàn", () => {
    const { data, width, height } = brickPixels();
    const face = pixel(data, width, width / 4, height / 4);
    const joint = pixel(data, width, width / 4, 0);
    expect(joint[1] - face[1]).toBeGreaterThan(8);
    for (let i = 3; i < data.length; i += 4) expect(data[i]).toBe(255);
  });

  it("mặt đá: vân nhẹ, không loang quá 40 mức", () => {
    const { data } = stonePixels();
    let [min, max] = [255, 0];
    for (let i = 0; i < data.length; i += 4) {
      min = Math.min(min, data[i]);
      max = Math.max(max, data[i]);
    }
    expect(max).toBeGreaterThan(min);
    expect(max - min).toBeLessThanOrEqual(40);
  });

  it("phòng để phản chiếu: có đèn sáng phía trên, sàn tối hơn trần", () => {
    const { data, width, height } = roomPixels();
    const row = (y: number) => {
      const reds = [];
      for (let x = 0; x < width; x++) reds.push(pixel(data, width, x, y)[0]);
      return reds;
    };
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const upper = row(Math.round(height * 0.75));
    expect(Math.max(...upper)).toBeGreaterThanOrEqual(250);
    expect(mean(row(2))).toBeLessThan(mean(row(height - 3)));
  });
});
