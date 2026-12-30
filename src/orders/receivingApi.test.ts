import { beforeEach, describe, expect, it, vi } from "vitest";

// Ranh giới ngoài: chỉ giả lập lời gọi Supabase, không giả lập hàm nội bộ.
const rpc = vi.fn();
vi.mock("../lib/supabase", () => ({ supabase: { rpc } }));

const { receiveLines, settleLines } = await import("./receivingApi");

beforeEach(() => rpc.mockReset());

const line = (lineId: string) => ({
  lineId,
  received: 5,
  damaged: 1,
  mfgDate: null,
});

describe("receiveLines", () => {
  it("gọi receive_order_lines một lần với toàn bộ p_lines và giữ mfg null", async () => {
    rpc.mockResolvedValue({ error: null });
    const lines = [
      line("a"),
      { lineId: "b", received: 3, damaged: 0, mfgDate: "2026-10-15" },
    ];
    expect(await receiveLines(lines)).toEqual({ error: null });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("receive_order_lines", {
      p_lines: [
        { line_id: "a", received: 5, damaged: 1, mfg: null, note: null },
        {
          line_id: "b",
          received: 3,
          damaged: 0,
          mfg: "2026-10-15",
          note: null,
        },
      ],
    });
  });

  it("gửi note của từng dòng và đặt null khi thiếu note", async () => {
    rpc.mockResolvedValue({ error: null });
    const lines = [
      line("a"),
      { lineId: "b", received: 3, damaged: 0, mfgDate: null, note: null },
      {
        lineId: "c",
        received: 2,
        damaged: 0,
        mfgDate: "2026-10-15",
        note: "bao bị xì",
      },
    ];
    expect(await receiveLines(lines)).toEqual({ error: null });
    expect(rpc).toHaveBeenCalledWith("receive_order_lines", {
      p_lines: [
        { line_id: "a", received: 5, damaged: 1, mfg: null, note: null },
        { line_id: "b", received: 3, damaged: 0, mfg: null, note: null },
        {
          line_id: "c",
          received: 2,
          damaged: 0,
          mfg: "2026-10-15",
          note: "bao bị xì",
        },
      ],
    });
  });

  it("trả { error: null } và không gọi rpc khi danh sách rỗng", async () => {
    expect(await receiveLines([])).toEqual({ error: null });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ánh xạ lỗi trùng (23505)", async () => {
    rpc.mockResolvedValue({ error: { code: "23505", message: "dup" } });
    expect(await receiveLines([line("a")])).toEqual({
      error: "Dòng này đã được nhận rồi",
    });
  });

  it("lỗi dữ liệu (22023) trả nguyên lời của máy chủ", async () => {
    rpc.mockResolvedValue({
      error: { code: "22023", message: "Cần nhập Ngày sản xuất" },
    });
    expect(await receiveLines([line("a")])).toEqual({
      error: "Cần nhập Ngày sản xuất",
    });
  });

  it("mất mạng trả thông báo kiểm tra mạng", async () => {
    rpc.mockResolvedValue({ error: { code: "", message: "down" } });
    expect(await receiveLines([line("a")])).toEqual({
      error: "Không lưu được. Kiểm tra mạng.",
    });
  });

  it("máy chủ từ chối vì lỗi khác thì không đổ cho mạng", async () => {
    rpc.mockResolvedValue({ error: { code: "42P17", message: "x" } });
    expect(await receiveLines([line("a")])).toEqual({
      error: "Máy chủ chưa lưu được. Thử lại, vẫn lỗi thì báo Quản trị.",
    });
  });
});

describe("settleLines", () => {
  it("gọi settle_owed_lines một lần với toàn bộ p_lines", async () => {
    rpc.mockResolvedValue({ error: null });
    const lines = [
      { itemId: "x", qty: 1, mfgDate: null },
      { itemId: "y", qty: 2, mfgDate: "2026-11-01" },
    ];
    expect(await settleLines(lines)).toEqual({ error: null });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("settle_owed_lines", {
      p_lines: [
        { item_id: "x", qty: 1, mfg: null },
        { item_id: "y", qty: 2, mfg: "2026-11-01" },
      ],
    });
  });

  it("trả { error: null } và không gọi rpc khi danh sách rỗng", async () => {
    expect(await settleLines([])).toEqual({ error: null });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("lỗi mạng trả thông báo kiểm tra mạng", async () => {
    rpc.mockResolvedValue({ error: { code: "", message: "down" } });
    expect(await settleLines([{ itemId: "x", qty: 1, mfgDate: null }])).toEqual(
      {
        error: "Không lưu được. Kiểm tra mạng.",
      }
    );
  });
});
