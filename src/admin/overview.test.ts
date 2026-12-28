import { describe, expect, it } from "vitest";
import {
  afterLoad,
  branchOverview,
  expiryList,
  pagePhase,
  sortByUrgency,
  waitingList,
  waitingEntries,
  type SupplierRow,
} from "./overview";

const row = (
  id: string,
  kind: SupplierRow["kind"],
  qty: number,
  day: string,
  extra: Partial<SupplierRow> = {}
): SupplierRow => ({
  id,
  item_id: "x",
  kind,
  qty,
  receipt_id: null,
  note: null,
  created_by: "u1",
  created_at: `${day}T03:00:00Z`,
  ...extra,
});

describe("waitingEntries (mỗi lần thiếu/hư một dòng)", () => {
  it("nhận bù trừ vào lần cũ nhất trước, giữ lịch sử bù ở dòng đó", () => {
    const got = waitingEntries(
      [
        row("c", "settled", 4, "2026-12-03", { created_by: "u2" }),
        row("b", "damaged", 2, "2026-12-02"),
        row("a", "short", 3, "2026-12-01"),
      ],
      new Map(),
      "2026-12-05"
    );
    expect(got).toEqual([
      {
        id: "b",
        itemId: "x",
        kind: "damaged",
        qty: 1,
        total: 2,
        reason: null,
        createdAt: "2026-12-02T03:00:00Z",
        createdBy: "u1",
        days: 3,
        settled: [{ at: "2026-12-03T03:00:00Z", by: "u2", qty: 1 }],
      },
    ]);
  });

  it("lý do lấy từ dòng nợ, không có thì từ phiếu nhận; chờ lâu nhất lên đầu", () => {
    const got = waitingEntries(
      [
        row("b", "short", 1, "2026-12-04", { receipt_id: "r1" }),
        row("a", "damaged", 1, "2026-12-01", {
          item_id: "y",
          note: "Rách bao",
        }),
      ],
      new Map([["r1", " Giao thiếu "]]),
      "2026-12-04"
    );
    expect(got.map((e) => [e.id, e.reason, e.days])).toEqual([
      ["a", "Rách bao", 3],
      ["b", "Giao thiếu", 0],
    ]);
  });
});

const item = (id: string, extra = {}) => ({
  id,
  name: `Món ${id}`,
  unit: "Hộp",
  case_name: null,
  case_size: null,
  sub_unit: null,
  sub_size: null,
  is_hidden: false,
  shelf_life: 5,
  shelf_life_unit: "day" as const,
  shelf_life_from_receipt_days: null,
  shelf_life_after_open: null,
  shelf_life_after_open_unit: "day" as const,
  ...extra,
});

const receive = (seq: number, itemId: string, qty: number, mfg: string) => ({
  id: `m${seq}`,
  seq,
  item_id: itemId,
  kind: "receive" as const,
  qty,
  mfg_date: mfg,
  entered_on: null,
  from_mfg_date: null,
  target_id: null,
  created_at: `${mfg}T03:00:00Z`,
});

describe("branchOverview", () => {
  it("tách Quá hạn và Gần hết, đếm số Lô hết hạn từng ngày trong 7 ngày tới", () => {
    const got = branchOverview(
      {
        items: [
          item("old"),
          item("soon"),
          item("week"),
          item("hidden", { is_hidden: true }),
        ] as never,
        movements: [
          receive(1, "old", 1, "2026-12-01"),
          receive(2, "soon", 2, "2026-12-07"),
          receive(3, "week", 3, "2026-12-10"),
          receive(4, "hidden", 1, "2026-12-01"),
        ] as never,
        inUse: [],
        owed: [row("a", "short", 1, "2026-12-01", { item_id: "old" })],
        receiptNotes: new Map(),
      },
      "2026-12-10"
    );
    expect(got.expired.map((r) => r.item.id)).toEqual(["old"]);
    expect(got.soon.map((r) => r.item.id)).toEqual(["soon"]);
    expect(got.upcoming).toEqual([0, 1, 0, 0, 1, 0, 0]);
    expect(got.waiting).toHaveLength(1);
    expect(got.late).toBe(1);
  });

  it("quán nhiều việc gấp nhất lên đầu: quá hạn, rồi chờ quá 3 ngày, rồi gần hết", () => {
    const branch = (
      name: string,
      expired: number,
      late: number,
      soon: number
    ) => ({
      name,
      expired: Array(expired).fill(0),
      late,
      soon: Array(soon).fill(0),
      waiting: [],
    });
    expect(
      sortByUrgency([
        branch("Gần", 0, 0, 5),
        branch("Chờ", 0, 2, 0),
        branch("Hạn", 1, 0, 0),
      ]).map((b) => b.name)
    ).toEqual(["Hạn", "Chờ", "Gần"]);
  });
});

describe("danh sách gộp nhiều quán", () => {
  const waiting = (id: string, kind: "short" | "damaged", days: number) => ({
    id,
    kind,
    days,
  });
  const branches = [
    {
      id: "a",
      waiting: [waiting("1", "short", 2), waiting("2", "damaged", 5)],
      expired: [{ key: "k1", until: "2026-12-09" }],
      soon: [],
    },
    {
      id: "b",
      waiting: [waiting("3", "short", 7)],
      expired: [{ key: "k2", until: "2026-12-01" }],
      soon: [],
    },
  ];

  it("hàng chờ: lâu nhất lên đầu, lọc theo quán, loại và chờ quá 3 ngày", () => {
    const ids = (filter: Parameters<typeof waitingList>[1]) =>
      waitingList(branches, filter).map((r) => `${r.branch.id}${r.entry.id}`);
    expect(ids({})).toEqual(["b3", "a2", "a1"]);
    expect(ids({ branchId: "a" })).toEqual(["a2", "a1"]);
    expect(ids({ kind: "short" })).toEqual(["b3", "a1"]);
    expect(ids({ late: true })).toEqual(["b3", "a2"]);
  });

  it("hạn: quá lâu nhất lên đầu, lọc theo quán", () => {
    const keys = (branchId: string | null) =>
      expiryList(branches, "expired", branchId).map((r) => r.row.key);
    expect(keys(null)).toEqual(["k2", "k1"]);
    expect(keys("a")).toEqual(["k1"]);
  });
});

describe("tải từng quán", () => {
  const ok = { status: "ok" as const, data: 1, stale: false };

  it("còn quán chưa tải xong lần đầu thì cả trang đang tải", () => {
    expect(pagePhase(["a", "b"], { a: ok })).toBe("loading");
  });

  it("một quán lỗi thì quán khác vẫn hiện", () => {
    expect(pagePhase(["a", "b"], { a: ok, b: { status: "error" } })).toBe(
      "ready"
    );
  });

  it("mọi quán lỗi thì không dựng số liệu, kể cả khi đang thử lại", () => {
    expect(pagePhase(["a"], { a: { status: "error" } })).toBe("failed");
    expect(pagePhase(["a"], { a: { status: "loading" } })).toBe("failed");
  });

  it("Thử lại một quán không đưa cả trang về đang tải", () => {
    expect(pagePhase(["a", "b"], { a: ok, b: { status: "loading" } })).toBe(
      "ready"
    );
  });

  it("tải lại lỗi thì giữ số cũ và đánh dấu chưa cập nhật", () => {
    expect(afterLoad(ok, null)).toEqual({ ...ok, stale: true });
    expect(afterLoad({ ...ok, stale: true }, 2)).toEqual({ ...ok, data: 2 });
  });

  it("lần tải đầu hay lần Thử lại mà lỗi thì báo lỗi", () => {
    expect(afterLoad(undefined, null)).toEqual({ status: "error" });
    expect(afterLoad({ status: "loading" }, null)).toEqual({
      status: "error",
    });
  });

  it("quán không có gì thì mọi số bằng 0", () => {
    const empty = branchOverview(
      {
        items: [],
        movements: [],
        inUse: [],
        owed: [],
        receiptNotes: new Map(),
      },
      "2026-12-29"
    );
    expect(empty.waiting).toEqual([]);
    expect(empty.expired).toEqual([]);
    expect(empty.soon).toEqual([]);
    expect(empty.late).toBe(0);
    expect(empty.upcoming).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});
