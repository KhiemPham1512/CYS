import { describe, expect, it } from "vitest";
import { PRESSED_OPACITY, PRESSED_SCALE, pressTarget } from "./pressFeedback";

describe("pressTarget", () => {
  it("nút thường: mờ từ 1 và thu nhẹ", () => {
    expect(pressTarget({}, false)).toEqual({
      opacity: [1, PRESSED_OPACITY],
      scale: [1, PRESSED_SCALE],
    });
  });

  it("nút đang mờ (tắt) giữ độ mờ gốc làm mốc", () => {
    expect(pressTarget({ opacity: 0.5 }, false).opacity).toEqual([
      0.5,
      0.5 * PRESSED_OPACITY,
    ]);
  });

  it("nút có transform riêng thì không thu", () => {
    expect(
      pressTarget({ transform: [{ rotate: "45deg" }] }, false).scale
    ).toBeNull();
  });

  it("giảm chuyển động: chỉ mờ, không thu", () => {
    const t = pressTarget(undefined, true);
    expect(t.scale).toBeNull();
    expect(t.opacity).toEqual([1, PRESSED_OPACITY]);
  });
});
