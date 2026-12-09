import { describe, expect, it } from "vitest";
import {
  AUDIT_CATEGORIES,
  addDays,
  fixableUse,
  groupByDay,
  presetRange,
} from "./auditView";

type TestRow = {
  table_name: string;
  action: string;
  logged_at: string;
  item_id: string | null;
  new_data: unknown;
};

function makeRow(overrides: Partial<TestRow> = {}): TestRow {
  return {
    table_name: "stock_movements",
    action: "use",
    logged_at: "2026-12-09T03:00:00Z",
    item_id: "item-1",
    new_data: { id: "use-1", qty: 2, voided: false },
    ...overrides,
  };
}

describe("AUDIT_CATEGORIES", () => {
  it("keeps the 5 filter categories in spec order", () => {
    expect(AUDIT_CATEGORIES).toEqual([
      { key: "use", label: "Ghi dùng" },
      { key: "stock", label: "Kho" },
      { key: "order", label: "Đặt và Nhận hàng" },
      { key: "catalog", label: "Danh mục" },
      { key: "account", label: "Tài khoản và quán" },
    ]);
  });
});

describe("addDays", () => {
  it("adds and subtracts days across month and year boundaries in UTC", () => {
    expect(addDays("2026-12-09", 0)).toBe("2026-12-09");
    expect(addDays("2026-12-09", -6)).toBe("2026-12-03");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
  });
});

describe("presetRange", () => {
  it("computes date ranges for all, today, and 7d", () => {
    expect(presetRange("all", "2026-12-09")).toEqual({ from: null, to: null });
    expect(presetRange("today", "2026-12-09")).toEqual({
      from: "2026-12-09",
      to: "2026-12-09",
    });
    expect(presetRange("7d", "2026-12-09")).toEqual({
      from: "2026-12-03",
      to: "2026-12-09",
    });
    expect(presetRange("7d", "2026-01-03")).toEqual({
      from: "2025-12-28",
      to: "2026-01-03",
    });
  });
});

describe("groupByDay", () => {
  it("returns empty list when there are no rows", () => {
    expect(groupByDay([], "2026-12-09")).toEqual([]);
  });

  it("groups consecutive rows by Vietnam local date and formats labels", () => {
    // 2026-12-08T17:30:00Z là 00:30 ngày 09/12 giờ Việt Nam (UTC+7).
    const r1 = { id: "r1", logged_at: "2026-12-09T04:00:00Z" };
    const r2 = { id: "r2", logged_at: "2026-12-08T17:30:00Z" };
    const r3 = { id: "r3", logged_at: "2026-12-08T16:59:59Z" };
    const r4 = { id: "r4", logged_at: "2026-12-07T08:00:00Z" };

    expect(groupByDay([r1, r2, r3, r4], "2026-12-09")).toEqual([
      { day: "2026-12-09", label: "Hôm nay", rows: [r1, r2] },
      { day: "2026-12-08", label: "Hôm qua", rows: [r3] },
      { day: "2026-12-07", label: "07/12/2026", rows: [r4] },
    ]);
  });

  it("labels yesterday correctly across year boundary", () => {
    const r = { id: "r1", logged_at: "2025-12-31T10:00:00Z" };
    expect(groupByDay([r], "2026-01-01")).toEqual([
      { day: "2025-12-31", label: "Hôm qua", rows: [r] },
    ]);
  });
});

describe("fixableUse", () => {
  const today = "2026-12-09";

  it("returns fixable info for an active use movement logged today in VN time", () => {
    expect(fixableUse(makeRow(), today)).toEqual({
      id: "use-1",
      itemId: "item-1",
      qty: 2,
    });
    // Tương thích lúc migration chưa thêm khóa voided (voided là undefined).
    expect(
      fixableUse(
        makeRow({
          logged_at: "2026-12-08T17:30:00Z",
          new_data: { id: "use-2", qty: 0.5 },
        }),
        today
      )
    ).toEqual({
      id: "use-2",
      itemId: "item-1",
      qty: 0.5,
    });
  });

  it("returns null for non-use rows, voided rows, invalid data, or past days", () => {
    expect(
      fixableUse(makeRow({ table_name: "items", action: "update" }), today)
    ).toBeNull();
    expect(fixableUse(makeRow({ action: "count" }), today)).toBeNull();
    expect(fixableUse(makeRow({ action: "void" }), today)).toBeNull();
    expect(fixableUse(makeRow({ item_id: null }), today)).toBeNull();
    expect(fixableUse(makeRow({ new_data: null }), today)).toBeNull();
    expect(fixableUse(makeRow({ new_data: "invalid" }), today)).toBeNull();
    expect(fixableUse(makeRow({ new_data: { qty: 2 } }), today)).toBeNull();
    expect(
      fixableUse(makeRow({ new_data: { id: 123, qty: 2 } }), today)
    ).toBeNull();
    expect(
      fixableUse(
        makeRow({ new_data: { id: "use-1", qty: 2, voided: true } }),
        today
      )
    ).toBeNull();
    expect(
      fixableUse(makeRow({ new_data: { id: "use-1", qty: 0 } }), today)
    ).toBeNull();
    expect(
      fixableUse(makeRow({ new_data: { id: "use-1", qty: -1 } }), today)
    ).toBeNull();
    expect(
      fixableUse(makeRow({ new_data: { id: "use-1", qty: "2" } }), today)
    ).toBeNull();
    expect(
      fixableUse(makeRow({ new_data: { id: "use-1", qty: Number.NaN } }), today)
    ).toBeNull();
    // 2026-12-08T16:59:59Z vẫn là 23:59:59 hôm qua theo giờ Việt Nam.
    expect(
      fixableUse(makeRow({ logged_at: "2026-12-08T16:59:59Z" }), today)
    ).toBeNull();
  });
});
