import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseQty } from "../stock/qty";
import { HOLD_STEPS, PAUSE_STEPS, flipFrom, typingFrame } from "./demoFrames";
import { ALL_TOPICS } from "./topics";

describe("Hướng dẫn", () => {
  it("mỗi chủ đề có id riêng và ít nhất một trang", () => {
    const ids = ALL_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of ALL_TOPICS) {
      expect(t.pages.length).toBeGreaterThan(0);
      // Thanh trang: mỗi vạch ≥44px, 4 vạch là tối đa vừa màn 320px (GuideSheet).
      expect(t.pages.length, t.id).toBeLessThanOrEqual(4);
    }
  });

  it("ví dụ và hoạt cảnh gõ số khớp đúng cách app đọc số", () => {
    const pages = ALL_TOPICS.flatMap((t) => t.pages);
    const checks = [
      ...pages.flatMap((p) => p.examples ?? []),
      ...pages.flatMap((p) => (p.demo?.kind === "type" ? [p.demo] : [])),
    ].flatMap((e) => (e.qty ? [{ input: e.input, qty: e.qty }] : []));
    expect(checks.length).toBeGreaterThan(5);
    for (const { input, qty } of checks) {
      expect(
        parseQty(input, {
          caseSize: qty.caseSize,
          byPercent: !!qty.byPercent,
          units: qty.units,
        }),
        input
      ).toEqual({ ok: true, value: qty.value });
    }
  });

  it("video hướng dẫn có file thật, nhẹ, mỗi clip dùng một chỗ", () => {
    const videos = ALL_TOPICS.flatMap((t) => t.pages).flatMap((p) =>
      p.video ? [p.video] : []
    );
    expect(videos.length).toBeGreaterThan(0);
    expect(new Set(videos).size).toBe(videos.length);
    for (const v of videos) {
      const file = `assets/guide/${v}.mp4`;
      expect(existsSync(file), file).toBe(true);
      // Đóng gói trong app: giữ APK nhẹ (720×900, không tiếng).
      expect(statSync(file).size, file).toBeLessThan(500_000);
    }
  });

  it("hoạt cảnh bấm trỏ vào một ô có thật", () => {
    for (const p of ALL_TOPICS.flatMap((t) => t.pages))
      if (p.demo?.kind === "tap")
        expect(p.demo.items[p.demo.target], p.heading).toBeDefined();
  });
});

describe("typingFrame", () => {
  it("gõ từng ký tự, giữ kết quả, để trống rồi lặp lại", () => {
    expect(typingFrame("1T+3", 0)).toEqual({ text: "", done: false });
    expect(typingFrame("1T+3", 2)).toEqual({ text: "1T", done: false });
    expect(typingFrame("1T+3", 4)).toEqual({ text: "1T+3", done: true });
    expect(typingFrame("1T+3", 4 + HOLD_STEPS - 1).done).toBe(true);
    expect(typingFrame("1T+3", 4 + HOLD_STEPS)).toEqual({
      text: "",
      done: false,
    });
    const cycle = 4 + HOLD_STEPS + PAUSE_STEPS;
    expect(typingFrame("1T+3", cycle + 2)).toEqual(typingFrame("1T+3", 2));
  });
});

describe("flipFrom", () => {
  const W = 360;
  it("vuốt trái sang trang sau, vuốt phải về trang trước", () => {
    expect(flipFrom(-80, 10, 100, W)).toBe(1);
    expect(flipFrom(80, -10, 300, W)).toBe(-1);
  });
  it("chạm nửa phải sang trang sau, nửa trái về trang trước", () => {
    expect(flipFrom(2, 3, 250, W)).toBe(1);
    expect(flipFrom(-3, 0, 90, W)).toBe(-1);
  });
  it("kéo dọc hoặc kéo ngắn giữa chừng thì không lật", () => {
    expect(flipFrom(60, 120, 200, W)).toBe(0);
    expect(flipFrom(30, 0, 200, W)).toBe(0);
  });
});
