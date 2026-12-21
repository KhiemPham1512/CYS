import { describe, expect, it } from "vitest";
import { HUB_SECTIONS } from "../navigation/tabs";
import { HUB_ICON, fanSpots, rayBetween } from "./hubLayout";

const N = HUB_SECTIONS.flatMap((s) => s.items).length; // số ô thật trên Hub
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

// Khung một ô: hộp icon 52px + nhãn một dòng bên dưới (~72px rộng, như "Đọc ảnh đơn" cỡ 12 đậm).
const boxes = (p: { x: number; y: number }) => [
  [
    p.x - HUB_ICON / 2,
    p.y - HUB_ICON / 2,
    p.x + HUB_ICON / 2,
    p.y + HUB_ICON / 2,
  ],
  [p.x - 36, p.y + 30, p.x + 36, p.y + 46],
];
const overlap = (a: number[], b: number[]) =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

describe("fanSpots", () => {
  it("đặt đủ ô, tất cả nằm trên nút Hub và trong màn từ 320 tới 1200px", () => {
    for (const W of [320, 360, 390, 430, 1200]) {
      const hub = { x: W / 2, y: 700 };
      const spots = fanSpots(W, hub, N);
      expect(spots).toHaveLength(N);
      for (const s of spots) {
        expect(s.x - HUB_ICON / 2).toBeGreaterThanOrEqual(8);
        expect(s.x + HUB_ICON / 2).toBeLessThanOrEqual(W - 8);
        expect(s.y).toBeLessThan(hub.y - HUB_ICON);
      }
    }
  });

  it("ô và nhãn không chồng nhau trên màn 360–430px", () => {
    for (const W of [360, 390, 430]) {
      const spots = fanSpots(W, { x: W / 2, y: 700 }, N);
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++)
          for (const a of boxes(spots[i]))
            for (const b of boxes(spots[j]))
              expect(overlap(a, b), `ô ${i} và ${j} ở ${W}px`).toBe(false);
    }
  });

  it("cụm ô ở gần nút Hub, nhưng vẫn chừa đoạn dải đủ dài", () => {
    const hub = { x: 195, y: 790 };
    for (const s of fanSpots(390, hub, N)) {
      expect(dist(s, hub)).toBeGreaterThan(100);
      expect(dist(s, hub)).toBeLessThan(400);
    }
  });

  it("ô đầu ở bên trái, ô cuối ở bên phải (đọc theo thứ tự)", () => {
    const spots = fanSpots(390, { x: 195, y: 700 }, N);
    expect(spots[0].x).toBeLessThan(195);
    expect(spots[N - 1].x).toBeGreaterThan(195);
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
