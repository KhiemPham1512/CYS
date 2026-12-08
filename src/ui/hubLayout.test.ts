import { describe, expect, it } from "vitest";
import { HUB_ICON, fanSpots, rayBetween } from "./hubLayout";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("fanSpots", () => {
  it("đặt đủ ô, tất cả nằm trên nút Hub và trong màn từ 320 tới 1200px", () => {
    for (const W of [320, 360, 390, 430, 1200]) {
      const hub = { x: W / 2, y: 700 };
      const spots = fanSpots(W, hub, 7);
      expect(spots).toHaveLength(7);
      for (const s of spots) {
        expect(s.x - HUB_ICON / 2).toBeGreaterThanOrEqual(8);
        expect(s.x + HUB_ICON / 2).toBeLessThanOrEqual(W - 8);
        expect(s.y).toBeLessThan(hub.y - HUB_ICON);
      }
    }
  });

  it("ô có khoảng trống giữa nhau trên màn 360px (đủ thấy hạt chạy qua)", () => {
    const spots = fanSpots(360, { x: 180, y: 700 }, 7);
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++)
        expect(dist(spots[i], spots[j])).toBeGreaterThanOrEqual(HUB_ICON + 22);
  });

  it("cụm ô ở gần nút Hub, nhưng vẫn chừa đoạn dải đủ dài", () => {
    const hub = { x: 195, y: 790 };
    for (const s of fanSpots(390, hub, 7)) {
      expect(dist(s, hub)).toBeGreaterThan(150);
      expect(dist(s, hub)).toBeLessThan(320);
    }
  });

  it("ô đầu ở bên trái, ô cuối ở bên phải (đọc theo thứ tự)", () => {
    const spots = fanSpots(390, { x: 195, y: 700 }, 7);
    expect(spots[0].x).toBeLessThan(195);
    expect(spots[6].x).toBeGreaterThan(195);
  });
});

describe("rayBetween", () => {
  it("dải bắt đầu ở tâm Hub và dừng ở mép ô", () => {
    const r = rayBetween({ x: 0, y: 100 }, { x: 0, y: 0 });
    expect(r).toEqual({ x: 0, y: 100, len: 100 - HUB_ICON / 2, angle: -90 });
  });

  it("góc theo hướng ô (sang phải là 0 độ)", () => {
    expect(rayBetween({ x: 0, y: 0 }, { x: 80, y: 0 }).angle).toBe(0);
  });
});
