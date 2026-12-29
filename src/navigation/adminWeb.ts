import type { GlyphKey } from "../ui/icons";

export type AdminPageKey =
  "overview" | "audit" | "users" | "catalog" | "usage" | "suggest";

export const ADMIN_PAGES: {
  key: AdminPageKey;
  label: string;
  icon: GlyphKey;
  ownerOnly?: boolean;
}[] = [
  { key: "overview", label: "Tổng quan", icon: "building", ownerOnly: true },
  { key: "audit", label: "Nhật ký", icon: "history" },
  { key: "usage", label: "Số liệu", icon: "chart" },
  { key: "suggest", label: "AI đặt hàng", icon: "cart" },
  { key: "users", label: "Người dùng", icon: "users" },
  { key: "catalog", label: "Danh mục", icon: "package" },
];

export const adminPages = (owner: boolean) =>
  ADMIN_PAGES.filter((p) => owner || !p.ownerOnly);

export const WIDE_LAYOUT = 900;

export type WebMode = "console" | "app";

export function adminWebView(
  isWeb: boolean,
  isAdmin: boolean,
  choice: WebMode | null
): WebMode | "choose" {
  if (!isWeb || !isAdmin) return "app";
  return choice ?? "choose";
}
