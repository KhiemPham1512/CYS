import { supabase } from "../lib/supabase";
import { rpcError } from "./errors";

export type Branch = { branch_id: string; branch_name: string };

// RLS: Quản trị cấp cao đọc được mọi quán, người khác chỉ quán mình.
export async function listBranches(): Promise<{
  data: Branch[] | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("branch_settings")
    .select("branch_id, branch_name")
    .order("branch_name");
  return { data, error: error ? "Không tải được danh sách Chi nhánh." : null };
}

// Quán = dòng members của chính mình (mỗi người đúng một quán), kèm tên quán trong cùng một request.
// Không đọc branch_settings trước: Quản trị cấp cao đọc được mọi quán nên có thể vào nhầm quán.
export async function loadMyBranch(userId: string): Promise<{
  data: { branch: Branch; isAdmin: boolean } | null;
  error: boolean;
}> {
  const { data, error } = await supabase
    .from("members")
    .select("is_admin, branches(branch_settings(branch_id, branch_name))")
    .eq("user_id", userId)
    .maybeSingle();
  const branch = data?.branches?.branch_settings;
  return {
    data: branch ? { branch, isAdmin: data.is_admin } : null,
    error: !!error,
  };
}

export async function isOwner(): Promise<{
  owner: boolean;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc("is_owner");
  return {
    owner: data === true,
    error: error ? "Không kiểm tra được quyền Quản trị cấp cao." : null,
  };
}

export async function createBranch(name: string, templateId: string) {
  const { data, error } = await supabase.rpc("create_branch", {
    p_name: name,
    p_template: templateId,
  });
  return { data, error: rpcError(error) };
}

export type BranchSheet = {
  title?: string;
  order_zh?: string;
  stock_zh?: string;
  tea_out_zh?: string;
  tea_stock_zh?: string;
};

export async function loadBranchSettings(branchId: string) {
  const { data, error } = await supabase
    .from("branch_settings")
    .select("sheet, shifts")
    .eq("branch_id", branchId)
    .maybeSingle();
  return {
    sheet: (data?.sheet ?? {}) as BranchSheet,
    shifts: data?.shifts ?? [],
    error: error ? "Không tải được Cài đặt Chi nhánh." : null,
  };
}

// Chữ để trống: tờ dùng mặc định (tên quán viết hoa, không chữ Trung). shifts: 6 mốc "HH:MM" (src/branches/shifts.ts).
export async function updateBranch(
  branchId: string,
  name: string,
  sheet: Required<BranchSheet>,
  shifts: string[]
) {
  const { error } = await supabase.rpc("update_branch", {
    p_branch: branchId,
    p_name: name,
    p_title: sheet.title,
    p_order_zh: sheet.order_zh,
    p_stock_zh: sheet.stock_zh,
    p_tea_out_zh: sheet.tea_out_zh,
    p_tea_stock_zh: sheet.tea_stock_zh,
    p_shifts: shifts,
  });
  return { error: rpcError(error) };
}

export async function setOwner(userId: string, owner: boolean) {
  const { error } = await supabase.rpc("set_owner", {
    p_user: userId,
    p_owner: owner,
  });
  return { error: rpcError(error) };
}

// confirm = tên quán gõ lại; máy chủ chỉ xóa quán không còn Người dùng.
export async function deleteBranch(branchId: string, confirm: string) {
  const { error } = await supabase.rpc("delete_branch", {
    p_branch: branchId,
    p_confirm: confirm,
  });
  return { error: rpcError(error) };
}

export async function moveMember(userId: string, toBranchId: string) {
  const { error } = await supabase.rpc("move_member", {
    p_user: userId,
    p_to: toBranchId,
  });
  return { error: rpcError(error) };
}
