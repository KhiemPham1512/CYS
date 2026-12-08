import { describe, expect, it } from "vitest";
import { activeDayOf } from "./activeDay";

describe("activeDayOf", () => {
  const days = ["2026-12-07", "2026-12-08", "2026-12-09"];
  it("mặc định ngày cũ nhất; newest thì ngày mới nhất", () => {
    expect(activeDayOf(days, null)).toBe("2026-12-07");
    expect(activeDayOf(days, null, true)).toBe("2026-12-09");
  });
  it("giữ ngày đã chọn nếu còn; hết thì về mặc định", () => {
    expect(activeDayOf(days, "2026-12-08", true)).toBe("2026-12-08");
    expect(activeDayOf(days, "2026-12-01", true)).toBe("2026-12-09");
  });
  it("không có ngày nào", () => {
    expect(activeDayOf([], null, true)).toBeUndefined();
  });
});
