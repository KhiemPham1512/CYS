import { expect, it, vi } from "vitest";

const insert = vi.hoisted(() => vi.fn());
vi.mock("../lib/supabase", () => ({
  supabase: { from: () => ({ insert }) },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));
vi.mock("./ledgerStore", () => ({
  readLedgerText: vi.fn(),
  writeLedgerText: vi.fn(),
  clearLedgers: vi.fn(),
}));

import { saveCount } from "./api";

const rows = [{ item_id: "i1", qty: 1, expected_qty: 0, qty_text: null }];

it("Kiểm kho bị máy chủ từ chối thì không báo lỗi mạng", async () => {
  insert.mockResolvedValue({
    error: { code: "42P17", message: "infinite recursion detected in policy" },
  });
  expect((await saveCount("b1", rows)).error).toBe(
    "Máy chủ chưa lưu được. Thử lại, vẫn lỗi thì báo Quản trị."
  );
});

it("Kiểm kho mất mạng thì nhắc kiểm tra mạng", async () => {
  insert.mockResolvedValue({ error: { code: "", message: "Failed to fetch" } });
  expect((await saveCount("b1", rows)).error).toBe(
    "Không lưu được. Kiểm tra mạng."
  );
});
