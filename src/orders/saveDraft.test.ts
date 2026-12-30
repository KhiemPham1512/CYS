import { expect, it, vi } from "vitest";

const single = vi.hoisted(() => vi.fn());
const insertLines = vi.hoisted(() => vi.fn());
vi.mock("../lib/supabase", () => ({
  supabase: {
    from: (table: string) =>
      table === "purchase_orders"
        ? { insert: () => ({ select: () => ({ single }) }) }
        : { insert: insertLines },
  },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));

import { saveDraft } from "./api";

const save = () =>
  saveDraft(
    "b1",
    "g1",
    { order: null, lines: [] },
    new Map([["i1", 2]]),
    new Set(["i1"])
  );
const refused = "Máy chủ chưa lưu được. Thử lại, vẫn lỗi thì báo Quản trị.";

it("máy chủ từ chối tạo đơn nháp thì không báo lỗi mạng", async () => {
  single.mockResolvedValue({ data: null, error: { code: "42P17" } });
  expect(await save()).toEqual({ orderId: null, error: refused });
});

it("tạo đơn được nhưng máy chủ từ chối ghi món thì không báo lỗi mạng", async () => {
  single.mockResolvedValue({ data: { id: "o1" }, error: null });
  insertLines.mockResolvedValue({ error: { code: "42P17" } });
  expect(await save()).toEqual({ orderId: "o1", error: refused });
});

it("mất mạng thì nhắc kiểm tra mạng", async () => {
  single.mockResolvedValue({ data: null, error: { code: "" } });
  expect((await save()).error).toBe("Không lưu được. Kiểm tra mạng.");
});
