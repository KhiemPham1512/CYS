import AsyncStorage from "@react-native-async-storage/async-storage";
import { subscribeTables } from "../lib/subscribeTables";
import { supabase } from "../lib/supabase";
import { initialsOf } from "../profile/name";
import { buildTimeline, type ShiftEvent } from "./timeline";

export const MAX_MESSAGE = 1000;
const LIMIT = 1000; // giới hạn dòng mỗi lần của PostgREST

// Dòng thời gian Bàn giao ca trong [since, until). Ghi dùng bị hủy luôn cùng ngày nên khoảng theo ngày đủ cặp use/void.
// shortcut: mỗi bảng tối đa 1000 dòng mới nhất mỗi khoảng; quán đông hơn thì chia khoảng nhỏ hơn hoặc tải theo trang.
export async function loadShiftEvents(
  branchId: string,
  since: string,
  until?: string
): Promise<ShiftEvent[]> {
  const end = until ?? "infinity";
  const [movements, inUse, messages] = await Promise.all([
    supabase
      .from("stock_movements")
      .select("id, kind, item_id, qty, voids_id, created_by, created_at")
      .eq("branch_id", branchId)
      .in("kind", ["use", "void"])
      .gte("created_at", since)
      .lt("created_at", end)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("in_use")
      .select("id, item_id, ended_at, ended_reason")
      .eq("branch_id", branchId)
      .eq("ended_reason", "replaced")
      .gte("ended_at", since)
      .lt("ended_at", end)
      .order("ended_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("shift_messages")
      .select("id, body, created_by, created_at")
      .eq("branch_id", branchId)
      .gte("created_at", since)
      .lt("created_at", end)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);
  const error = movements.error ?? inUse.error ?? messages.error;
  if (error) throw error;
  return buildTimeline({
    movements: movements.data ?? [],
    inUse: inUse.data ?? [],
    messages: messages.data ?? [],
  });
}

export async function sendShiftMessage(
  branchId: string,
  text: string
): Promise<{ error: string | null }> {
  const body = text.trim();
  if (!body) return { error: "Chưa nhập nội dung." };
  if (body.length > MAX_MESSAGE)
    return { error: `Tin nhắn tối đa ${MAX_MESSAGE} ký tự.` };
  const { error } = await supabase
    .from("shift_messages")
    .insert({ branch_id: branchId, body });
  return { error: error ? "Không gửi được. Kiểm tra mạng." : null };
}

// Chỉ Quản trị quán xóa được (RLS); người khác xóa thì DB bỏ qua, không báo lỗi.
export async function deleteShiftMessage(
  id: string
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .from("shift_messages")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return { error: "Không xóa được. Kiểm tra mạng." };
  return { error: data.length === 0 ? "Không có quyền xóa tin này." : null };
}

// Tên + ảnh đại diện của người cùng Chi nhánh; chưa đặt tên thì email, chưa có ảnh thì chữ cái đầu.
export type ShiftPerson = {
  name: string;
  avatar: string | null;
  initials: string;
};

export async function loadShiftPeople(
  branchId: string
): Promise<Map<string, ShiftPerson>> {
  const [emails, profiles] = await Promise.all([
    supabase.rpc("branch_member_emails", { p_branch_id: branchId }),
    supabase.from("profiles").select("user_id, display_name, avatar"),
  ]);
  if (emails.error) throw emails.error;
  const byUser = new Map((profiles.data ?? []).map((p) => [p.user_id, p]));
  return new Map(
    (emails.data ?? []).map((r) => {
      const p = byUser.get(r.user_id);
      const name = p?.display_name ?? null;
      return [
        r.user_id,
        {
          name: name ?? r.email,
          avatar: p?.avatar ?? null,
          initials: initialsOf(name, r.email),
        },
      ];
    })
  );
}

// shortcut: realtime không lọc được sự kiện xóa theo branch_id, nên tin bị Quản trị xóa chỉ biến mất ở máy khác
// khi tải lại; cần ngay thì nghe thêm DELETE không lọc (chỉ nhận id).
export function subscribeShift(
  branchId: string,
  onChange: () => void
): () => void {
  return subscribeTables(
    "shift",
    branchId,
    ["stock_movements", "in_use", "shift_messages"],
    onChange
  );
}

// Mốc "đã xem" lưu trên máy theo Người dùng + Chi nhánh (không cần bảng). Lỗi đọc/ghi bỏ qua: chỉ ảnh hưởng số chưa đọc.
const seenKey = (userId: string, branchId: string) =>
  `shift-seen:${userId}:${branchId}`;

export async function loadLastSeen(
  userId: string,
  branchId: string
): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(seenKey(userId, branchId));
  } catch {
    return null;
  }
}

export async function saveLastSeen(
  userId: string,
  branchId: string,
  at: string
): Promise<void> {
  try {
    await AsyncStorage.setItem(seenKey(userId, branchId), at);
  } catch {
    // bỏ qua
  }
}
