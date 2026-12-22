import { describe, expect, it } from "vitest";
import { playHeights } from "./layout";

const FIXED = 174 + 88; // khay ly + thanh dưới
const total = (h: ReturnType<typeof playHeights>) =>
  h.custH + h.cardH + h.sceneH + FIXED;

describe("playHeights", () => {
  it("màn cao: đủ cỡ, cảnh nhận phần còn lại", () => {
    const h = playHeights(390, 844, 1, true, FIXED);
    expect(h).toMatchObject({ slotMax: 130, cardH: 132 });
    expect(total(h)).toBe(844);
    expect(h.sceneH).toBeGreaterThan(160);
  });

  it.each([
    [360, 688, 1, true],
    [360, 616, 1, true],
    [360, 616, 3, false],
    [320, 640, 5, false],
    [412, 700, 1, true],
  ] as const)("màn thấp %dx%d không tràn khung", (w, height, slots, easy) => {
    const h = playHeights(w, height, slots, easy, FIXED);
    expect(total(h)).toBeLessThanOrEqual(height);
    expect(h.sceneH).toBeGreaterThanOrEqual(120);
  });

  it("thu thẻ công thức trước, còn thiếu mới thu khách", () => {
    expect(playHeights(360, 720, 1, true, FIXED)).toMatchObject({
      slotMax: 130,
      cardH: 113,
    });
    const h = playHeights(360, 688, 1, true, FIXED);
    expect(h.cardH).toBe(100);
    expect(h.slotMax).toBeLessThan(130);
  });
});
