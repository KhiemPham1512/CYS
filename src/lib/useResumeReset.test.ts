import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  AppState: { addEventListener: vi.fn() },
  Platform: { OS: "android" },
}));

const { resumeWatcher } = await import("./useResumeReset");

const MIN = 60_000;

describe("resumeWatcher", () => {
  it("chạy ngầm từ 30 phút thì báo nạp lại khi mở lại, dưới 30 phút thì không", () => {
    let now = 0;
    const onReset = vi.fn();
    const watch = resumeWatcher(onReset, () => now);

    watch("background");
    now = 29 * MIN;
    watch("active");
    expect(onReset).not.toHaveBeenCalled();

    watch("background");
    now += 30 * MIN;
    watch("active");
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("tính từ lần đầu ẩn: nhiều sự kiện background liền nhau không dời mốc", () => {
    let now = 0;
    const onReset = vi.fn();
    const watch = resumeWatcher(onReset, () => now);

    watch("background");
    now = 20 * MIN;
    watch("background");
    now = 31 * MIN;
    watch("active");
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("active khi chưa từng ẩn (mở app) thì không nạp lại", () => {
    const onReset = vi.fn();
    resumeWatcher(onReset, () => 99 * MIN)("active");
    expect(onReset).not.toHaveBeenCalled();
  });
});
