import { messageForDbError } from "../../supabase/functions/admin-users/logic.ts";

// create_branch / move_member tự báo lỗi tiếng Việt (mã 22023, P0002, 42501); còn lại dịch như admin-users.
const OWN_MESSAGE = new Set(["22023", "P0002", "42501"]);

export function rpcError(
  error: { code?: string; hint?: string; message?: string } | null
): string | null {
  if (!error) return null;
  // Trigger đã báo 22023; chỉ hai lệnh cùng lúc mới chạm unique index (20261218110000).
  if (error.message?.includes("branch_settings_name_unique_idx"))
    return "Đã có Chi nhánh tên này";
  return OWN_MESSAGE.has(error.code ?? "") && error.message
    ? error.message
    : messageForDbError(error);
}
