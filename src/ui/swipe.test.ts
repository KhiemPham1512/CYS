import { describe, expect, it } from "vitest";
import { swipeDismiss } from "./swipe";

describe("swipeDismiss: vuốt ngang ô thông báo", () => {
  it("kéo đủ xa sang trái hoặc phải thì tắt theo hướng kéo", () => {
    expect(swipeDismiss(90, 0)).toBe(1);
    expect(swipeDismiss(-90, 0)).toBe(-1);
    expect(swipeDismiss(80, 0)).toBe(1); // đúng ngưỡng là tắt
  });
  it("kéo ngắn nhưng hất nhanh cũng tắt", () => {
    expect(swipeDismiss(20, 0.8)).toBe(1);
    expect(swipeDismiss(-20, -0.8)).toBe(-1);
  });
  it("kéo ngắn và chậm thì trả về chỗ cũ", () => {
    expect(swipeDismiss(40, 0.1)).toBe(0);
    expect(swipeDismiss(0, 0)).toBe(0);
  });
});
