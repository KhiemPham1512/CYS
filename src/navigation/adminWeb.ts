import type { GlyphKey } from "../ui/icons";

// Web: Quản trị chọn bảng điều khiển hoặc app tồn kho; nhân viên dùng app đầy đủ (iPhone qua Safari). Điện thoại giữ nguyên app.
export type AdminPageKey = "overview" | "audit" | "users" | "catalog" | "usage";

export const ADMIN_PAGES: {
  key: AdminPageKey;
  label: string;
  icon: GlyphKey;
  ownerOnly?: boolean;
}[] = [
  { key: "overview", label: "Tổng quan", icon: "building", ownerOnly: true },
  { key: "audit", label: "Nhật ký", icon: "history" },
  { key: "usage", label: "Số liệu", icon: "chart" },
  { key: "users", label: "Người dùng", icon: "users" },
  { key: "catalog", label: "Danh mục", icon: "package" },
];

export const adminPages = (owner: boolean) =>
  ADMIN_PAGES.filter((p) => owner || !p.ownerOnly);

// Từ bề rộng này trở lên các màn quản trị dùng bố cục máy tính (thanh bên, bảng).
export const WIDE_LAYOUT = 900;

export type WebMode = "console" | "app";

// Quản trị trên web (máy tính hoặc iPhone qua Safari) chọn mỗi lần đăng nhập: Quản trị hay app tồn kho.
export function adminWebView(
  isWeb: boolean,
  isAdmin: boolean,
  choice: WebMode | null
): WebMode | "choose" {
  if (!isWeb || !isAdmin) return "app";
  return choice ?? "choose";
}
