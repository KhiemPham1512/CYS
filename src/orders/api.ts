import { fetchAllById } from "../lib/fetchAllById";
import { NET_ERROR, saveError } from "../lib/saveError";
import { subscribeTables } from "../lib/subscribeTables";
import type { Tables } from "../lib/database.types";
import { rpcError } from "../branches/errors";
import { supabase } from "../lib/supabase";
import type { TeaQty, TeaSlot } from "./teaSheet";

export type OrderRow = Tables<"purchase_orders">;
export type OrderLineRow = Omit<Tables<"purchase_order_lines">, "branch_id">;

const RECENT_ORDERS_MS = 7 * 24 * 60 * 60 * 1000;
const LINE_COLUMNS = "id, order_id, item_id, qty";
const RECENT_LINE_COLUMNS =
  `${LINE_COLUMNS}, purchase_receipts(created_at)` as const;

const newestFirst = (a: OrderRow, b: OrderRow) =>
  b.created_at.localeCompare(a.created_at);

type ReceiptTime = { order_line_id: string; created_at: string };
export type OrderHistory = {
  orders: OrderRow[];
  lines: OrderLineRow[];
  receipts: ReceiptTime[];
};

export async function loadRecentOrders(
  branchId: string
): Promise<OrderHistory & { receivedLineIds: Set<string> }> {
  const since = new Date(Date.now() - RECENT_ORDERS_MS).toISOString();
  const [recent, olderLines, lastPlaced] = await Promise.all([
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_orders")
        .select(`*, purchase_order_lines(${RECENT_LINE_COLUMNS})`)
        .eq("branch_id", branchId)
        .or(`placed_at.is.null,placed_at.gte.${since}`)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_order_lines")
        .select(
          `${RECENT_LINE_COLUMNS}, purchase_orders!inner(*), settled:purchase_receipts(id)`
        )
        .eq("branch_id", branchId)
        .lt("purchase_orders.placed_at", since)
        .lt("settled.created_at", since)
        .is("settled", null)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
    supabase
      .from("purchase_orders")
      .select("*")
      .eq("branch_id", branchId)
      .not("placed_at", "is", null)
      .order("placed_at", { ascending: false })
      .limit(1),
  ]);
  if (lastPlaced.error) throw lastPlaced.error;

  const orders = new Map(lastPlaced.data.map((o) => [o.id, o]));
  const lines: OrderLineRow[] = [];
  const receipts: ReceiptTime[] = [];
  const addLine = ({
    id,
    order_id,
    item_id,
    qty,
    purchase_receipts: receipt,
  }: OrderLineRow & { purchase_receipts: { created_at: string } | null }) => {
    lines.push({ id, order_id, item_id, qty });
    if (receipt)
      receipts.push({ order_line_id: id, created_at: receipt.created_at });
  };
  for (const line of olderLines) {
    orders.set(line.order_id, line.purchase_orders);
    addLine(line);
  }
  for (const { purchase_order_lines, ...order } of recent) {
    orders.set(order.id, order);
    purchase_order_lines.forEach(addLine);
  }
  return {
    orders: [...orders.values()].sort(newestFirst),
    lines,
    receipts,
    receivedLineIds: new Set(receipts.map((r) => r.order_line_id)),
  };
}

export async function loadOrderHistory(
  branchId: string
): Promise<OrderHistory> {
  const [orders, lines, receipts] = await Promise.all([
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_orders")
        .select("*")
        .eq("branch_id", branchId)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_order_lines")
        .select(LINE_COLUMNS)
        .eq("branch_id", branchId)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
    fetchAllById((after, limit) =>
      supabase
        .from("purchase_receipts")
        .select("id, order_line_id, created_at")
        .eq("branch_id", branchId)
        .gt("id", after)
        .order("id")
        .limit(limit)
    ),
  ]);
  orders.sort(newestFirst);
  return { orders, lines, receipts };
}

// Lưu nháp: tạo đơn nếu chưa có, rồi đồng bộ dòng (thêm/sửa/xóa) theo `wanted` (món → số lượng > 0).
// shortcut: nhiều lệnh nối nhau, không giao dịch; lỗi giữa chừng thì lần Lưu sau đồng bộ lại.
export async function saveDraft(
  branchId: string,
  groupId: string,
  existing: { order: OrderRow | null; lines: OrderLineRow[] },
  wanted: Map<string, number>,
  scope: Set<string> // món đang hiển thị: chỉ xóa dòng của các món này, giữ dòng món đã ẩn/đổi Nhóm
): Promise<{ orderId: string | null; error: string | null }> {
  let orderId = existing.order?.id ?? null;
  if (!orderId) {
    const { data, error } = await supabase
      .from("purchase_orders")
      .insert({ branch_id: branchId, group_id: groupId })
      .select("id")
      .single();
    if (error) return { orderId: null, error: saveError(error) };
    orderId = data.id;
  }

  const have = new Map(existing.lines.map((l) => [l.item_id, l]));
  const toInsert = [...wanted]
    .filter(([item]) => !have.has(item))
    .map(([item_id, qty]) => ({
      order_id: orderId,
      branch_id: branchId,
      item_id,
      qty,
    }));
  const toDelete = existing.lines
    .filter((l) => scope.has(l.item_id) && !wanted.has(l.item_id))
    .map((l) => l.id);
  const toUpdate = existing.lines.filter(
    (l) => wanted.has(l.item_id) && wanted.get(l.item_id) !== l.qty
  );

  const results = await Promise.all([
    toInsert.length
      ? supabase.from("purchase_order_lines").insert(toInsert)
      : null,
    toDelete.length
      ? supabase.from("purchase_order_lines").delete().in("id", toDelete)
      : null,
    ...toUpdate.map((l) =>
      supabase
        .from("purchase_order_lines")
        .update({ qty: wanted.get(l.item_id) })
        .eq("id", l.id)
    ),
  ]);
  const failed = results.find((r) => r?.error)?.error;
  if (failed) return { orderId, error: saveError(failed) };
  return { orderId, error: null };
}

// Nút "Đặt hàng": khóa đơn; thời điểm do máy chủ đặt (trigger). Chỉ khóa đơn còn nháp.
export async function placeOrder(
  orderId: string
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .from("purchase_orders")
    .update({ placed_at: new Date().toISOString() })
    .eq("id", orderId)
    .is("placed_at", null)
    .select("id");
  if (error) return { error: saveError(error) };
  return { error: data?.length ? null : "Đơn này đã được đặt hoặc xóa rồi." };
}

export async function deleteDraft(
  orderId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("purchase_orders")
    .delete()
    .eq("id", orderId);
  return { error: error ? saveError(error) : null };
}

// Xóa một dòng của đơn ĐÃ ĐẶT khi chưa nhận (mọi thành viên); hàm DB kiểm điều kiện và ghi Nhật ký.
export async function deleteOrderLine(
  lineId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("delete_order_line", {
    p_line: lineId,
  });
  if (!error) return { error: null };
  return {
    error: error.code
      ? "Không xóa được (món có thể đã nhận hàng hoặc đã bị xóa)."
      : NET_ERROR,
  };
}

export function subscribeOrders(
  branchId: string,
  onChange: () => void
): () => void {
  return subscribeTables(
    "orders",
    branchId,
    ["purchase_orders", "purchase_order_lines"],
    onChange
  );
}

// Dữ liệu "in trên tờ" của Chi nhánh (tiêu đề, chữ Trung) cho mẫu tờ đặt hàng/tồn kho.
export async function loadBranchSheet(branchId: string): Promise<unknown> {
  const { data, error } = await supabase
    .from("branch_settings")
    .select("sheet")
    .eq("branch_id", branchId)
    .maybeSingle();
  return error ? null : (data?.sheet ?? null); // lỗi thì dùng tên/đơn vị trong app, không làm hỏng màn Đặt hàng
}

export async function loadTeaOut(branchId: string, sinceDay: string) {
  const { data, error } = await supabase
    .from("tea_out_lines")
    .select("day, slot, item_id, mfg_date, qty, created_at")
    .eq("branch_id", branchId)
    .gte("day", sinceDay)
    .order("slot")
    .order("mfg_date");
  if (error) throw error;
  return data;
}

export async function saveTeaOut(
  branchId: string,
  day: string,
  slot: TeaSlot,
  lines: TeaQty[]
): Promise<string | null> {
  const { error } = await supabase.rpc("save_tea_out", {
    p_branch: branchId,
    p_day: day,
    p_slot: slot,
    p_lines: lines,
  });
  return rpcError(error);
}
