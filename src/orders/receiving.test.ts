import { describe, expect, it } from "vitest";
import {
  allocateReceipt,
  owedBreakdown,
  owedNotes,
  planGroupReceipt,
  planGroupSettle,
  namesWithoutMfg,
  planReceipt,
  planReturn,
  waitingByItem,
} from "./receiving";

const base = {
  ordered: 10,
  received: 10,
  damaged: 0,
  mfgDate: null,
  tracksMfg: false,
  note: "Giao thiếu",
};

describe("planReceipt", () => {
  it("thiếu hoặc hư mà chưa ghi lý do: không cho nhận; đủ hàng thì không cần", () => {
    const error = "Cần ghi lý do thiếu/hư";
    expect(planReceipt({ ...base, received: 7, note: "  " })).toEqual({
      ok: false,
      error,
    });
    expect(planReceipt({ ...base, damaged: 2, note: null })).toEqual({
      ok: false,
      error,
    });
    expect(planReceipt({ ...base, note: null }).ok).toBe(true);
  });

  it("đủ hàng: toàn bộ vào kho, không thiếu, không hư", () => {
    expect(planReceipt(base)).toEqual({
      ok: true,
      good: 10,
      short: 0,
      damaged: 0,
      mfgDate: null,
    });
  });

  it("món theo dõi Ngày sản xuất thiếu ngày: không cho nhận", () => {
    const r = planReceipt({ ...base, tracksMfg: true });
    expect(r).toEqual({ ok: false, error: "Cần nhập Ngày sản xuất" });
  });

  it("số không hợp lệ: nhận quá số đặt, hư quá số nhận, số âm", () => {
    expect(planReceipt({ ...base, received: 11 })).toEqual({
      ok: false,
      error: "Nhận nhiều hơn số đã đặt",
    });
    expect(planReceipt({ ...base, received: 5, damaged: 6 })).toEqual({
      ok: false,
      error: "Hàng hư nhiều hơn số đã nhận",
    });
    expect(planReceipt({ ...base, received: -1 }).ok).toBe(false);
    expect(planReceipt({ ...base, damaged: -1 }).ok).toBe(false);
  });

  it("nhận toàn hàng hư: không có hàng tốt nên không cần Ngày sản xuất", () => {
    expect(
      planReceipt({ ...base, tracksMfg: true, received: 5, damaged: 5 })
    ).toEqual({ ok: true, good: 0, short: 5, damaged: 5, mfgDate: null });
  });

  it("thiếu hàng: chỉ phần nhận vào kho, phần chưa giao thành Thiếu", () => {
    expect(planReceipt({ ...base, received: 7 })).toMatchObject({
      ok: true,
      good: 7,
      short: 3,
      damaged: 0,
    });
  });

  it("hàng hư: trừ khỏi phần vào kho, ghi phần hư", () => {
    expect(planReceipt({ ...base, damaged: 2 })).toMatchObject({
      ok: true,
      good: 8,
      short: 0,
      damaged: 2,
    });
  });
});

describe("waitingByItem (Chờ nhà cung cấp)", () => {
  it("Thiếu + Trả hư trừ phần đã nhận bù, theo từng món", () => {
    const waiting = waitingByItem([
      { item_id: "x", kind: "short", qty: 3 },
      { item_id: "x", kind: "damaged", qty: 2 },
      { item_id: "x", kind: "settled", qty: 4 },
      { item_id: "y", kind: "short", qty: 1 },
    ]);
    expect(waiting.get("x")).toBe(1);
    expect(waiting.get("y")).toBe(1);
  });

  it("nhận bù hết thì món biến mất khỏi danh sách; nhận bù quá không âm", () => {
    const waiting = waitingByItem([
      { item_id: "x", kind: "short", qty: 3 },
      { item_id: "x", kind: "settled", qty: 3 },
      { item_id: "z", kind: "short", qty: 1 },
      { item_id: "z", kind: "settled", qty: 5 },
    ]);
    expect(waiting.has("x")).toBe(false);
    expect(waiting.has("z")).toBe(false);
  });
});

describe("planGroupReceipt (một nút Nhận hàng cho cả Nhóm)", () => {
  const line = {
    key: "l1",
    name: "Món A",
    ordered: 10,
    short: 0,
    damaged: 0,
    mfgDate: null,
    tracksMfg: false,
    note: "Giao thiếu",
  };

  it("mọi món hợp lệ: ra kế hoạch từng dòng, số thiếu quy ra số thực nhận", () => {
    const r = planGroupReceipt([
      line,
      { ...line, key: "l2", name: "Món B", short: 3, damaged: 2 },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lines[0]).toMatchObject({ key: "l1", received: 10 });
    expect(r.lines[1]).toMatchObject({ key: "l2", received: 7 });
    expect(r.lines[1].plan).toMatchObject({ good: 5, short: 3, damaged: 2 });
  });

  it("món bắt buộc ngày mà chưa có ngày: chặn cả Nhóm, nêu đúng món", () => {
    const r = planGroupReceipt([
      line,
      { ...line, key: "l2", name: "Món theo dõi", tracksMfg: true },
    ]);
    expect(r).toEqual({
      ok: false,
      errors: [
        { key: "l2", name: "Món theo dõi", error: "Cần nhập Ngày sản xuất" },
      ],
    });
  });

  it("nhiều dòng sai: liệt kê hết; số thiếu quá số đặt cũng chặn", () => {
    const r = planGroupReceipt([
      { ...line, key: "a", name: "A", short: 11 },
      { ...line, key: "b", name: "B", tracksMfg: true },
    ]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.key)).toEqual(["a", "b"]);
  });
});

describe("planGroupSettle (nhận bù cho cả Nhóm trong tab Chờ nhà cung cấp)", () => {
  const line = {
    key: "x",
    name: "Món X",
    waiting: 5,
    stillMissing: 5, // mặc định: chưa về, không nhận gì
    mfgDate: null,
    tracksMfg: false,
  };

  it("món chưa chỉnh (còn thiếu = số đang chờ) thì bỏ qua, không nhận nhầm", () => {
    expect(planGroupSettle([line])).toEqual({ ok: true, lines: [] });
  });

  it("nhận một phần: số nhận = số chờ − số vẫn còn thiếu", () => {
    const r = planGroupSettle([{ ...line, stillMissing: 3 }]);
    expect(r).toEqual({
      ok: true,
      lines: [{ key: "x", qty: 2, mfgDate: null }],
    });
  });

  it("món bắt buộc ngày mà nhận có số lượng thì thiếu ngày sẽ chặn cả Nhóm", () => {
    const r = planGroupSettle([
      { ...line, stillMissing: 0, tracksMfg: true },
      { ...line, key: "y", name: "Món Y", stillMissing: 2 },
    ]);
    expect(r).toEqual({
      ok: false,
      errors: [{ key: "x", name: "Món X", error: "Cần nhập Ngày sản xuất" }],
    });
  });

  it("món bắt buộc ngày nhưng không nhận gì thì không cần ngày; số không hợp lệ bị chặn", () => {
    expect(planGroupSettle([{ ...line, tracksMfg: true }]).ok).toBe(true);
    expect(planGroupSettle([{ ...line, stillMissing: 6 }]).ok).toBe(false);
    expect(planGroupSettle([{ ...line, stillMissing: -1 }]).ok).toBe(false);
  });
});

describe("allocateReceipt (chia số nhận của món đã gộp về từng dòng đơn)", () => {
  const two = [
    { id: "a", qty: 6 },
    { id: "b", qty: 6 },
  ]; // đã sắp đơn cũ nhất trước

  it("nhận đủ: mỗi dòng nhận đủ số đã đặt", () => {
    expect(allocateReceipt(two, 0, 0)).toEqual([
      { id: "a", received: 6, damaged: 0 },
      { id: "b", received: 6, damaged: 0 },
    ]);
  });

  it("thiếu: hàng lấp đầy đơn cũ trước, phần thiếu rơi vào đơn mới nhất", () => {
    expect(allocateReceipt(two, 3, 0)).toEqual([
      { id: "a", received: 6, damaged: 0 },
      { id: "b", received: 3, damaged: 0 },
    ]);
    expect(allocateReceipt(two, 8, 0)).toEqual([
      { id: "a", received: 4, damaged: 0 },
      { id: "b", received: 0, damaged: 0 },
    ]);
  });

  it("hàng hư tính vào phần đã nhận của đơn cũ trước", () => {
    expect(allocateReceipt(two, 0, 8)).toEqual([
      { id: "a", received: 6, damaged: 6 },
      { id: "b", received: 6, damaged: 2 },
    ]);
  });

  it("tổng chia ra luôn khớp: nhận + thiếu = đã đặt, hư không vượt nhận", () => {
    const out = allocateReceipt(two, 5, 3);
    expect(out.reduce((s, l) => s + l.received, 0)).toBe(7);
    expect(out.reduce((s, l) => s + l.damaged, 0)).toBe(3);
    for (const l of out) expect(l.damaged).toBeLessThanOrEqual(l.received);
  });

  it("một dòng duy nhất: như planReceipt thường", () => {
    expect(allocateReceipt([{ id: "x", qty: 10 }], 3, 2)).toEqual([
      { id: "x", received: 7, damaged: 2 },
    ]);
  });
});

describe("planReturn", () => {
  const dated = { mfgDate: "2026-11-12", qty: 5 };
  const undated = { mfgDate: null, qty: 4, enteredOn: "2026-11-10" };

  it("trả trong số của Lô: ra khóa Lô và số lượng", () => {
    expect(planReturn(dated, 2)).toEqual({
      ok: true,
      qty: 2,
      mfgDate: "2026-11-12",
      enteredOn: null,
    });
    expect(planReturn(undated, 4)).toEqual({
      ok: true,
      qty: 4,
      mfgDate: null,
      enteredOn: "2026-11-10",
    });
  });
  it("chặn chưa chọn Lô, số ≤ 0, vượt số của Lô", () => {
    expect(planReturn(undefined, 1)).toEqual({
      ok: false,
      error: "Chưa chọn Lô",
    });
    expect(planReturn(dated, 0).ok).toBe(false);
    expect(planReturn(dated, 5.5)).toEqual({
      ok: false,
      error: "Trả nhiều hơn số của Lô",
    });
  });
});

describe("owedBreakdown (tách Thiếu / Hư / Đã nhận bù theo món)", () => {
  it("cộng riêng từng loại, không trừ chéo", () => {
    const b = owedBreakdown([
      { item_id: "x", kind: "short", qty: 3 },
      { item_id: "x", kind: "damaged", qty: 2 },
      { item_id: "x", kind: "short", qty: 1 },
      { item_id: "x", kind: "settled", qty: 4 },
      { item_id: "y", kind: "damaged", qty: 1 },
    ]);
    expect(b.get("x")).toEqual({ short: 4, damaged: 2, settled: 4 });
    expect(b.get("y")).toEqual({ short: 0, damaged: 1, settled: 0 });
  });
});

describe("owedNotes (ghi chú lý do thiếu theo món)", () => {
  it("dòng Trả hàng hư tự mang lý do, không cần phiếu nhận", () => {
    const notes = owedNotes(
      [{ item_id: "x", receipt_id: null, note: " Rách bao " }],
      []
    );
    expect(notes.get("x")).toEqual(["Rách bao"]);
  });

  it("gom ghi chú không trùng, bỏ qua null/rỗng và dòng không có receipt_id", () => {
    const notes = owedNotes(
      [
        { item_id: "x", receipt_id: "r1" },
        { item_id: "x", receipt_id: "r2" },
        { item_id: "x", receipt_id: "r3" },
        { item_id: "x", receipt_id: "r4" },
        { item_id: "x", receipt_id: "r5" },
        { item_id: "x", receipt_id: "r6" },
        { item_id: "x", receipt_id: null },
        { item_id: "y", receipt_id: "r3" },
        { item_id: "y", receipt_id: "r4" },
        { item_id: "y", receipt_id: "r5" },
      ],
      [
        { id: "r1", note: "bao bị xì" },
        { id: "r2", note: "bao bị xì" },
        { id: "r3", note: null },
        { id: "r4", note: "" },
        { id: "r5", note: "   " },
        { id: "r6", note: "giao thiếu 1 thùng" },
      ]
    );
    expect(notes.get("x")).toEqual(["bao bị xì", "giao thiếu 1 thùng"]);
    expect(notes.has("y")).toBe(false);
  });

  it("giữ tối đa 3 ghi chú gần nhất khi có nhiều hơn 3", () => {
    const notes = owedNotes(
      [
        { item_id: "x", receipt_id: "r1" },
        { item_id: "x", receipt_id: "r2" },
        { item_id: "x", receipt_id: "r3" },
        { item_id: "x", receipt_id: "r4" },
      ],
      [
        { id: "r1", note: "lý do 1" },
        { id: "r2", note: "lý do 2" },
        { id: "r3", note: "lý do 3" },
        { id: "r4", note: "lý do 4" },
      ]
    );
    const list = notes.get("x");
    expect(list).toHaveLength(3);
    expect(new Set(list)).toEqual(new Set(["lý do 2", "lý do 3", "lý do 4"]));
  });

  it("không lấy ghi chú từ phiếu nhận của món khác", () => {
    const notes = owedNotes(
      [
        { item_id: "x", receipt_id: "rx" },
        { item_id: "y", receipt_id: "ry" },
      ],
      [
        { id: "rx", note: "thiếu món X" },
        { id: "ry", note: "thiếu món Y" },
        { id: "rz", note: "phiếu món khác" },
      ]
    );
    expect(notes.get("x")).toEqual(["thiếu món X"]);
    expect(notes.get("y")).toEqual(["thiếu món Y"]);
  });
});

describe("namesWithoutMfg: món có hạn mà chưa ghi Ngày sản xuất", () => {
  const line = { name: "Món A", usesMfg: true, good: 5, mfgDate: null };

  it("nêu tên món có hàng vào kho mà để trống ngày", () => {
    expect(namesWithoutMfg([line])).toEqual(["Món A"]);
  });

  it("bỏ qua món đã ghi ngày, món không hạn và món thiếu trọn", () => {
    expect(
      namesWithoutMfg([
        { ...line, mfgDate: "2026-11-10" },
        { ...line, usesMfg: false },
        { ...line, good: 0 },
      ])
    ).toEqual([]);
  });
});
