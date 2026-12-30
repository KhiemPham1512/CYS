import { beforeEach, describe, expect, it, vi } from "vitest";

const SERVER_CAP = 1000;
type Row = Record<string, unknown> & { id: string; branch_id: string };
let tables: Record<string, Row[]> = {};
let failAt: { table: string; request: number } | null = null;
let requests: Record<string, number> = {};

vi.mock("../lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const filters: ((r: Row) => boolean)[] = [];
      let sortBy: { col: string; asc: boolean } | null = null;
      let limit = SERVER_CAP;
      const q = {
        select: () => q,
        eq: (col: string, v: unknown) => (filters.push((r) => r[col] === v), q),
        gt: (col: string, v: string) => (
          filters.push((r) => String(r[col]) > v),
          q
        ),
        order: (col: string, o?: { ascending?: boolean }) => (
          (sortBy = { col, asc: o?.ascending ?? true }),
          q
        ),
        limit: (n: number) => ((limit = Math.min(n, SERVER_CAP)), q),
        then: (ok: (r: unknown) => unknown) => {
          requests[table] = (requests[table] ?? 0) + 1;
          if (failAt?.table === table && failAt.request === requests[table])
            return ok({ data: null, error: new Error("mất mạng") });
          const rows = (tables[table] ?? []).filter((r) =>
            filters.every((f) => f(r))
          );
          const by = sortBy;
          if (by)
            rows.sort(
              (a, b) =>
                String(a[by.col]).localeCompare(String(b[by.col])) *
                (by.asc ? 1 : -1)
            );
          return ok({ data: rows.slice(0, limit), error: null });
        },
      };
      return q;
    },
  },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));

const { loadOrderHistory } = await import("./api");
const { loadOwedLedger, loadReceivingData } = await import("./receivingApi");

const uuid = (n: number) =>
  `${((n * 7919) % 1_000_003).toString(16).padStart(8, "0")}-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const many = (count: number, extra: (i: number) => object = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({
    id: uuid(i + 1),
    branch_id: "b1",
    ...extra(i),
  }));

beforeEach(() => {
  tables = {};
  failAt = null;
  requests = {};
});

describe("loadOrderHistory", () => {
  it("trả đủ dòng đơn khi Chi nhánh có hơn 1000 dòng, không lặp, không lẫn quán khác", async () => {
    tables.purchase_order_lines = [
      ...many(2300),
      { id: uuid(9999), branch_id: "b2" },
    ];
    const { lines } = await loadOrderHistory("b1");
    expect(lines).toHaveLength(2300);
    expect(new Set(lines.map((l) => l.id)).size).toBe(2300);
  });

  it("trả đủ đơn khi có hơn 1000 đơn, đơn mới nhất trước", async () => {
    const start = Date.parse("2026-01-01T00:00:00Z");
    tables.purchase_orders = many(1001, (i) => ({
      created_at: new Date(start + i * 60_000).toISOString(),
    }));
    const { orders } = await loadOrderHistory("b1");
    expect(orders).toHaveLength(1001);
    expect(orders[0].created_at).toBe("2026-01-01T16:40:00.000Z");
    expect(orders[1000].created_at).toBe("2026-01-01T00:00:00.000Z");
  });

  it("đúng 1000 dòng vẫn trả đủ", async () => {
    tables.purchase_order_lines = many(1000);
    expect((await loadOrderHistory("b1")).lines).toHaveLength(1000);
  });

  it("lỗi ở trang sau thì báo lỗi, không trả danh sách thiếu", async () => {
    tables.purchase_order_lines = many(1500);
    failAt = { table: "purchase_order_lines", request: 2 };
    await expect(loadOrderHistory("b1")).rejects.toThrow("mất mạng");
  });
});

describe("loadReceivingData", () => {
  it("Lý do thiếu lấy từ lần nhận, không tải mọi lần nhận", async () => {
    tables.supplier_owed = many(2, (i) => ({
      item_id: `item-${i}`,
      kind: "short",
      qty: 1,
      receipt_id: i === 0 ? "r1" : null,
      note: null,
      created_at: "2026-12-01T00:00:00Z",
      purchase_receipts: i === 0 ? { note: "hết hàng" } : null,
    }));
    const { owedNotes } = await loadReceivingData("b1");
    expect([...owedNotes]).toEqual([["item-0", ["hết hàng"]]]);
    expect(requests.purchase_receipts).toBeUndefined();
  });

  it("xếp sổ Chờ nhà cung cấp theo thời gian, không theo mã dòng", async () => {
    const owedRow = (id: string, day: string) => ({
      id,
      branch_id: "b1",
      item_id: "x",
      kind: "short",
      qty: 1,
      receipt_id: null,
      note: null,
      created_at: `${day}T00:00:00Z`,
    });
    tables.supplier_owed = [
      owedRow("a", "2026-12-05"),
      owedRow("b", "2026-12-01"),
    ];
    const { owed } = await loadOwedLedger("b1");
    expect(owed.map((r) => r.created_at.slice(0, 10))).toEqual([
      "2026-12-01",
      "2026-12-05",
    ]);
  });

  it("cộng đủ Chờ nhà cung cấp khi có hơn 1000 dòng", async () => {
    tables.supplier_owed = many(1100, () => ({
      item_id: "x",
      kind: "short",
      qty: 1,
      receipt_id: null,
      note: null,
      created_at: "2026-12-01T00:00:00Z",
    }));
    const { owed } = await loadReceivingData("b1");
    expect(owed).toHaveLength(1100);
  });
});
