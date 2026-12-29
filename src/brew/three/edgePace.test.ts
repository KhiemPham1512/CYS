import { describe, expect, it, vi } from "vitest";
import { START_PACE, holdFrameEnd, nextPace } from "./edgePace";

const run = (dt: number, seconds: number, from = START_PACE) => {
  let pace = from;
  for (let t = 0; t < seconds; t += dt) pace = nextPace(pace, dt);
  return pace;
};

describe("nextPace", () => {
  it("máy chạy 60 khung/giây thì giữ khử răng cưa", () => {
    expect(run(1 / 60, 60).off).toBe(false);
  });

  it("máy chạy 25 khung/giây kéo dài thì tắt", () => {
    expect(run(1 / 25, 12).off).toBe(true);
  });

  it("chậm trong 3 giây đầu lúc nạp cảnh thì chưa tính", () => {
    expect(run(1 / 60, 30, run(0.1, 2.9)).off).toBe(false);
  });

  it("ra khỏi app một phút rồi quay lại thì không tắt oan", () => {
    const back = nextPace(run(1 / 60, 10), 60);
    expect(back.off).toBe(false);
    expect(run(1 / 60, 10, back).off).toBe(false);
  });
});

describe("holdFrameEnd", () => {
  it("chặn endFrameEXP lúc vẽ khung phụ rồi trả lại", () => {
    const end = vi.fn();
    const context = { endFrameEXP: end };
    holdFrameEnd(context, () => context.endFrameEXP());
    expect(end).not.toHaveBeenCalled();
    expect(context.endFrameEXP).toBe(end);
  });

  it("vẽ lỗi giữa chừng vẫn trả lại endFrameEXP", () => {
    const end = vi.fn();
    const context = { endFrameEXP: end };
    expect(() =>
      holdFrameEnd(context, () => {
        throw new Error("vẽ lỗi");
      })
    ).toThrow("vẽ lỗi");
    expect(context.endFrameEXP).toBe(end);
  });
});
