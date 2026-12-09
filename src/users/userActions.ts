import {
  deniedFor,
  type AdminRequest,
  type CallerRole,
} from "../../supabase/functions/admin-users/logic.ts";

export type UserAction = "reset_password" | "set_admin" | "set_locked";

// Chuyển luật hiện nút sang hàm thuần dùng chung deniedFor với máy chủ.
export function userActions(
  role: CallerRole,
  user: {
    user_id: string;
    is_admin: boolean;
    is_owner: boolean;
    is_locked: boolean;
  },
  currentUserId: string
): UserAction[] {
  const self = user.user_id === currentUserId;
  const target = {
    is_admin: user.is_admin,
    is_owner: user.is_owner,
    is_self: self,
  };
  const can = (req: AdminRequest) => deniedFor(role, req, target) === null;
  const actions: UserAction[] = [];
  // password "" chỉ giữ chỗ: deniedFor xét quyền theo vai trò, không xét nội dung mật khẩu.
  if (can({ action: "set_password", user_id: user.user_id, password: "" })) {
    actions.push("reset_password");
  }
  if (
    !self &&
    can({
      action: "set_admin",
      user_id: user.user_id,
      is_admin: !user.is_admin,
    })
  ) {
    actions.push("set_admin");
  }
  if (
    !self &&
    can({ action: "set_locked", user_id: user.user_id, locked: true })
  ) {
    actions.push("set_locked");
  }
  return actions;
}
