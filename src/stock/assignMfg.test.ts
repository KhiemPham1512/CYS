import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Tables } from "../lib/database.types";
import type { Lot } from "./ledger";

let calledTable: string | null = null;
let insertedPayload: unknown = null;
let selectResult: {
  data: Tables<"stock_movements">[] | null;
  error: { message: string } | null;
} = { data: [], error: null };

vi.mock("../lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      calledTable = table;
      return {
        insert: (payload: unknown) => {
          insertedPayload = payload;
          return {
            select: () => Promise.resolve(selectResult),
          };
        },
      };
    },
  },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));
vi.mock("./ledgerStore", () => ({
  readLedgerText: vi.fn(),
  writeLedgerText: vi.fn(),
  clearLedgers: vi.fn(),
}));

import { assignMfg } from "./api";

const makeRow = (
  overrides: Partial<Tables<"stock_movements">> = {}
): Tables<"stock_movements"> => ({
  id: "m1",
  seq: 1,
  branch_id: "b1",
  item_id: "i1",
  kind: "assign_mfg",
  qty: 3,
  qty_text: null,
  mfg_date: "2026-12-01",
  entered_on: "2026-11-01",
  from_mfg_date: null,
  expected_qty: null,
  batch_id: null,
  note: null,
  order_line_id: null,
  voids_id: null,
  created_by: "u1",
  created_at: "2026-12-01T00:00:00Z",
  ...overrides,
});

beforeEach(() => {
  calledTable = null;
  insertedPayload = null;
  selectResult = { data: [], error: null };
  vi.clearAllMocks();
});

describe("assignMfg", () => {
  it("lô chưa có NSX: gửi entered_on, from_mfg_date null và trả về dòng vừa lưu", async () => {
    const row = makeRow();
    selectResult = { data: [row], error: null };
    const lot: Lot = { mfgDate: null, enteredOn: "2026-11-01", qty: 3 };

    const res = await assignMfg("b1", "i1", 3, "2026-12-01", lot);

    expect(calledTable).toBe("stock_movements");
    expect(insertedPayload).toEqual({
      branch_id: "b1",
      item_id: "i1",
      kind: "assign_mfg",
      qty: 3,
      mfg_date: "2026-12-01",
      entered_on: "2026-11-01",
      from_mfg_date: null,
    });
    expect(res).toEqual({ error: null, rows: [row] });
  });

  it("lô đã có NSX: gửi entered_on null, from_mfg_date cũ và trả về dòng vừa lưu", async () => {
    const row = makeRow({
      entered_on: null,
      from_mfg_date: "2026-10-01",
    });
    selectResult = { data: [row], error: null };
    const lot: Lot = { mfgDate: "2026-10-01", qty: 3 };

    const res = await assignMfg("b1", "i1", 3, "2026-12-01", lot);

    expect(calledTable).toBe("stock_movements");
    expect(insertedPayload).toEqual({
      branch_id: "b1",
      item_id: "i1",
      kind: "assign_mfg",
      qty: 3,
      mfg_date: "2026-12-01",
      entered_on: null,
      from_mfg_date: "2026-10-01",
    });
    expect(res).toEqual({ error: null, rows: [row] });
  });

  it("lỗi máy chủ: trả về thông báo lỗi và rows rỗng", async () => {
    selectResult = { data: null, error: { message: "network" } };
    const lot: Lot = { mfgDate: null, enteredOn: "2026-11-01", qty: 3 };

    const res = await assignMfg("b1", "i1", 3, "2026-12-01", lot);

    expect(res).toEqual({
      error: "Không lưu được. Kiểm tra mạng.",
      rows: [],
    });
  });
});
