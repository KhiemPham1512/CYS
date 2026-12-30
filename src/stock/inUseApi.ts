import { saveError } from "../lib/saveError";
import { subscribeTables } from "../lib/subscribeTables";
import { supabase } from "../lib/supabase";
import type { Tables } from "../lib/database.types";

export type InUseRow = Tables<"in_use">;

export async function loadInUse(branchId: string): Promise<InUseRow[]> {
  const { data, error } = await supabase
    .from("in_use")
    .select("*")
    .eq("branch_id", branchId)
    .is("ended_at", null)
    .order("opened_on");
  if (error) throw error;
  return data ?? [];
}

// Mỗi Ghi dùng món có hạn sau khui dài thêm một dòng Đang dùng (ngày khui = hôm nay do máy chủ đặt).
// Mỗi món chỉ một dòng đang mở: trigger ở DB tự Hết dòng cũ (ended_reason 'replaced', migration 20261208110000).
// use_id: lần Ghi dùng đã khui; hủy lần đó thì DB xóa dòng này và mở lại dòng cũ (migration 20261217100000).
// Trả lại ngày khui máy chủ đặt để báo đúng ngày trong Đang dùng (đồng hồ máy có thể lệch).
export async function openInUse(
  branchId: string,
  opens: { item_id: string; use_id?: string }[]
): Promise<{
  error: string | null;
  rows: Pick<InUseRow, "item_id" | "opened_on">[];
}> {
  if (opens.length === 0) return { error: null, rows: [] };
  const { data, error } = await supabase
    .from("in_use")
    .insert(opens.map((o) => ({ branch_id: branchId, ...o })))
    .select("item_id, opened_on");
  return {
    error: error ? "Không ghi được Đang dùng." : null,
    rows: data ?? [],
  };
}

export async function endInUse(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("in_use")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", id);
  return { error: error ? saveError(error) : null };
}

export function subscribeInUse(
  branchId: string,
  onChange: () => void
): () => void {
  return subscribeTables("in-use", branchId, ["in_use"], onChange);
}
