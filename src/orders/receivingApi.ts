import { fetchAllById } from "../lib/fetchAllById";
import { NET_ERROR, saveError } from "../lib/saveError";
import { subscribeTables } from "../lib/subscribeTables";
import { supabase } from "../lib/supabase";
import { owedNotes, type OwedRow } from "./receiving";
import type { ReceiptRow } from "./orders";

function mapRpcError(
  error: { code?: string; message: string } | null
): string | null {
  if (!error) return null;
  if (error.code === "23505") return "Dòng này đã được nhận rồi";
  if (error.code === "22023") return error.message;
  return saveError(error);
}

export async function loadReceivingData(branchId: string): Promise<{
  receivedLineIds: Set<string>;
  owed: OwedRow[];
  owedNotes: Map<string, string[]>;
}> {
  const { receipts, owed } = await loadOwedLedger(branchId);
  return {
    receivedLineIds: new Set(receipts.map((r) => r.order_line_id)),
    owed: owed.map(({ item_id, kind, qty }) => ({ item_id, kind, qty })),
    owedNotes: owedNotes(owed, receipts),
  };
}

export async function loadOwedLedger(branchId: string) {
  const [receipts, owed] = await Promise.all([
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_receipts")
        .select("order_line_id, id, note")
        .eq("branch_id", branchId)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
    fetchAllById((after, limit) =>
      supabase
        .from("supplier_owed")
        .select(
          "id, item_id, kind, qty, receipt_id, note, created_by, created_at"
        )
        .eq("branch_id", branchId)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
  ]);
  owed.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { receipts, owed: owed.map((o) => ({ ...o, qty: Number(o.qty) })) };
}

export async function loadReceiptTimes(branchId: string) {
  return fetchAllById((after, limit) =>
    supabase
      .from("purchase_receipts")
      .select("id, order_line_id, created_at")
      .eq("branch_id", branchId)
      .gt("id", after)
      .order("id")
      .limit(limit)
  );
}

// Trả hàng hư sau khi đã vào kho: trừ đúng một Lô (mfgDate hoặc enteredOn) và ghi vào Chờ nhà cung cấp.
export async function returnDamaged(
  itemId: string,
  qty: number,
  mfgDate: string | null,
  enteredOn: string | null,
  note: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("return_damaged", {
    p_item_id: itemId,
    p_qty: qty,
    p_mfg: mfgDate,
    p_entered_on: enteredOn,
    p_note: note,
  });
  return { error: mapRpcError(error) };
}

// Một giao dịch trên máy chủ: lỗi bất kỳ dòng nào thì không dòng nào được lưu.
export async function receiveLines(
  lines: {
    lineId: string;
    received: number;
    damaged: number;
    mfgDate: string | null;
    note?: string | null;
  }[]
): Promise<{ error: string | null }> {
  if (lines.length === 0) return { error: null };
  const { error } = await supabase.rpc("receive_order_lines", {
    p_lines: lines.map((l) => ({
      line_id: l.lineId,
      received: l.received,
      damaged: l.damaged,
      mfg: l.mfgDate,
      note: l.note ?? null,
    })),
  });
  return { error: mapRpcError(error) };
}

export async function settleLines(
  lines: { itemId: string; qty: number; mfgDate: string | null }[]
): Promise<{ error: string | null }> {
  if (lines.length === 0) return { error: null };
  const { error } = await supabase.rpc("settle_owed_lines", {
    p_lines: lines.map((l) => ({
      item_id: l.itemId,
      qty: l.qty,
      mfg: l.mfgDate,
    })),
  });
  return { error: mapRpcError(error) };
}

export function subscribeReceiving(
  branchId: string,
  onChange: () => void
): () => void {
  return subscribeTables(
    "receiving",
    branchId,
    ["purchase_receipts", "supplier_owed"],
    onChange
  );
}

// Các lần nhận từ mốc sinceIso (Quản trị xem để gỡ nhận nhầm).
// shortcut: cửa sổ cố định 3 ngày ở app (hàm DB cũng chặn), nhận nhầm cũ hơn thì nhờ chạy SQL; khi cần nới thì đổi cả hằng RECENT_MS và hàm undo_receipts.
export async function loadRecentReceipts(
  branchId: string,
  sinceIso: string
): Promise<ReceiptRow[]> {
  const { data, error } = await supabase
    .from("purchase_receipts")
    .select(
      "id, order_line_id, created_at, good_qty, short_qty, damaged_qty, note"
    )
    .eq("branch_id", branchId)
    .gte("created_at", sinceIso);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    ...r,
    good_qty: Number(r.good_qty),
    short_qty: Number(r.short_qty),
    damaged_qty: Number(r.damaged_qty),
  }));
}

// Gỡ các lần nhận (chỉ Quản trị): hàm DB xóa dòng sổ kho và bản ghi nhận, ghi Nhật ký.
export async function undoReceipts(
  receiptIds: string[]
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("undo_receipts", {
    p_receipts: receiptIds,
  });
  if (!error) return { error: null };
  return {
    error: error.code
      ? "Không gỡ được (lần nhận có hàng thiếu/hư, đã gỡ rồi hoặc bạn không phải Quản trị)."
      : NET_ERROR,
  };
}
