import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any> & { id: string };
type Filter = (r: Row) => boolean;
let tables: Record<string, Row[]> = {};
let failing: string | null = null;

const receiptOf = (lineId: string) =>
  (tables.purchase_receipts ?? []).find((r) => r.order_line_id === lineId) ??
  null;

const compare: Record<string, (a: any, b: any) => boolean> = {
  eq: (a, b) => a === b,
  is: (a, b) => a === b,
  gt: (a, b) => a !== null && a > b,
  gte: (a, b) => a !== null && a >= b,
  lt: (a, b) => a !== null && a < b,
};

vi.mock("../lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const own: Filter[] = [];
      const embedded: Record<string, Filter[]> = {};
      let inner = false;
      let limit = 1000;
      let newestPlaced = false;
      const keep = (row: Row | null, name: string) =>
        row && (embedded[name] ?? []).every((f) => f(row)) ? row : null;
      const join = (r: Row): Row => {
        if (table === "purchase_orders")
          return {
            ...r,
            purchase_order_lines: (tables.purchase_order_lines ?? [])
              .filter((l) => l.order_id === r.id)
              .map((l) => ({ ...l, purchase_receipts: receiptOf(l.id) })),
          };
        if (table === "purchase_order_lines")
          return {
            ...r,
            purchase_orders: keep(
              tables.purchase_orders.find((o) => o.id === r.order_id)!,
              "purchase_orders"
            ),
            purchase_receipts: receiptOf(r.id),
            settled: keep(receiptOf(r.id), "settled"),
          };
        return r;
      };
      const add = (op: string) => (col: string, value: unknown) => {
        const [name, field] = col.split(".");
        const target = field ? (embedded[name] ??= []) : own;
        target.push((r) => compare[op](r[field ?? name], value));
        return q;
      };
      const q: any = {
        select: (cols: string) => (
          (inner = cols.includes("purchase_orders!inner")),
          q
        ),
        eq: add("eq"),
        is: add("is"),
        gt: add("gt"),
        lt: add("lt"),
        not: (col: string, _op: string, value: unknown) => (
          own.push((r) => r[col] !== value),
          q
        ),
        or: (text: string) => {
          const parts = text.split(",").map((part): Filter => {
            const [col, op, ...rest] = part.split(".");
            const value = rest.join(".");
            return (r) => compare[op](r[col], value === "null" ? null : value);
          });
          own.push((r) => parts.some((f) => f(r)));
          return q;
        },
        order: (col: string) => ((newestPlaced = col === "placed_at"), q),
        limit: (n: number) => ((limit = Math.min(n, 1000)), q),
        then: (ok: (r: unknown) => unknown) => {
          if (failing === table)
            return ok({ data: null, error: new Error("mất mạng") });
          const rows = (tables[table] ?? [])
            .map(join)
            .filter((r) => own.every((f) => f(r)))
            .filter((r) => !inner || r.purchase_orders)
            .sort((a, b) =>
              newestPlaced
                ? b.placed_at.localeCompare(a.placed_at)
                : a.id.localeCompare(b.id)
            );
          return ok({ data: rows.slice(0, limit), error: null });
        },
      };
      return q;
    },
  },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));

const { loadRecentOrders } = await import("./api");

const NOW = Date.parse("2026-12-31T05:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const id = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const addOrder = (n: number, placedAt: string | null, branch = "b1") => {
  tables.purchase_orders.push({
    id: id(n),
    branch_id: branch,
    group_id: "g1",
    created_at: placedAt ?? daysAgo(0),
    placed_at: placedAt,
  });
};
const addLine = (
  n: number,
  order: number,
  receivedAt: string | null = null,
  branch = "b1"
) => {
  tables.purchase_order_lines.push({
    id: id(n),
    branch_id: branch,
    order_id: id(order),
    item_id: `item-${n}`,
    qty: 5,
  });
  if (receivedAt)
    tables.purchase_receipts.push({
      id: id(n + 500_000),
      branch_id: branch,
      order_line_id: id(n),
      created_at: receivedAt,
    });
};
const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  failing = null;
  tables = {
    purchase_orders: [],
    purchase_order_lines: [],
    purchase_receipts: [],
  };
});
afterEach(() => vi.useRealTimers());

describe("loadRecentOrders", () => {
  it("bỏ đơn cũ đã nhận xong, giữ đơn mới kể cả món đã nhận", async () => {
    addOrder(1, daysAgo(30));
    addLine(11, 1, daysAgo(29));
    addOrder(2, daysAgo(2));
    addLine(21, 2, daysAgo(1));
    addLine(22, 2);
    const got = await loadRecentOrders("b1");
    expect(ids(got.orders)).toEqual([id(2)]);
    expect(ids(got.lines)).toEqual([id(21), id(22)]);
    expect([...got.receivedLineIds]).toEqual([id(21)]);
    expect(got.receipts).toEqual([
      { order_line_id: id(21), created_at: daysAgo(1) },
    ]);
  });

  it("đơn cũ còn món chưa nhận thì vẫn có đơn và đúng món đó", async () => {
    addOrder(1, daysAgo(60));
    addLine(11, 1, daysAgo(59));
    addLine(12, 1);
    addOrder(2, daysAgo(1));
    const got = await loadRecentOrders("b1");
    expect(ids(got.orders)).toEqual([id(1), id(2)]);
    expect(ids(got.lines)).toEqual([id(12)]);
    expect(got.receivedLineIds.size).toBe(0);
  });

  it("món của đơn cũ vừa nhận hôm qua vẫn có, để Quản trị gỡ được", async () => {
    addOrder(1, daysAgo(20));
    addLine(11, 1, daysAgo(1));
    const got = await loadRecentOrders("b1");
    expect(ids(got.lines)).toEqual([id(11)]);
    expect([...got.receivedLineIds]).toEqual([id(11)]);
  });

  it("đơn nháp tạo từ lâu không mất", async () => {
    addOrder(1, null);
    tables.purchase_orders[0].created_at = daysAgo(90);
    addLine(11, 1);
    const got = await loadRecentOrders("b1");
    expect(got.orders).toHaveLength(1);
    expect(ids(got.lines)).toEqual([id(11)]);
  });

  it("quán nghỉ đặt lâu: vẫn biết đã có đơn sau đơn còn chờ", async () => {
    addOrder(1, daysAgo(40));
    addLine(11, 1);
    addOrder(2, daysAgo(35));
    addLine(21, 2, daysAgo(34));
    const got = await loadRecentOrders("b1");
    expect(got.orders.map((o) => o.id)).toEqual([id(2), id(1)]);
  });

  it("mỗi đơn chỉ có một lần dù nhiều món cũ chưa nhận, không lẫn quán khác", async () => {
    addOrder(1, daysAgo(20));
    addLine(11, 1);
    addLine(12, 1);
    addOrder(3, daysAgo(1), "b2");
    addLine(31, 3, null, "b2");
    const got = await loadRecentOrders("b1");
    expect(ids(got.orders)).toEqual([id(1)]);
    expect(got.lines).toHaveLength(2);
  });

  it("hơn 1000 món cũ chưa nhận vẫn trả đủ", async () => {
    addOrder(1, daysAgo(20));
    for (let n = 1000; n < 2300; n++) addLine(n, 1);
    expect((await loadRecentOrders("b1")).lines).toHaveLength(1300);
  });

  it.each(["purchase_orders", "purchase_order_lines"])(
    "tải %s lỗi thì báo lỗi, không trả danh sách thiếu",
    async (table) => {
      failing = table;
      await expect(loadRecentOrders("b1")).rejects.toThrow("mất mạng");
    }
  );
});
