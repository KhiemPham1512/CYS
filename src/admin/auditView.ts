import { localDate } from "../stock/ledger";

export type AuditCategory = "use" | "stock" | "order" | "catalog" | "account";

// Khóa khớp p_category của audit_feed (migration 20261209100000): máy chủ lọc Loại.
export const AUDIT_CATEGORIES: { key: AuditCategory; label: string }[] = [
  { key: "use", label: "Ghi dùng" },
  { key: "stock", label: "Kho" },
  { key: "order", label: "Đặt và Nhận hàng" },
  { key: "catalog", label: "Danh mục" },
  { key: "account", label: "Tài khoản và quán" },
];

type RowLike = {
  table_name: string;
  action: string;
  logged_at: string;
  item_id: string | null;
  new_data: unknown;
};

export type FixableUse = { id: string; itemId: string; qty: number };

export type DatePreset = "all" | "today" | "7d" | "custom";

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

// Tính theo UTC để không lệch ngày khi qua mốc đổi giờ hoặc múi giờ máy.
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function presetRange(
  preset: "all" | "today" | "7d",
  today: string
): { from: string | null; to: string | null } {
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") return { from: addDays(today, -6), to: today };
  return { from: null, to: null };
}

function dayLabel(day: string, today: string, yesterday: string): string {
  if (day === today) return "Hôm nay";
  if (day === yesterday) return "Hôm qua";
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

export function groupByDay<T extends { logged_at: string }>(
  rows: readonly T[],
  today: string
): { day: string; label: string; rows: T[] }[] {
  const yesterday = addDays(today, -1);
  const groups: { day: string; label: string; rows: T[] }[] = [];
  for (const row of rows) {
    const day = localDate(row.logged_at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) {
      last.rows.push(row);
    } else {
      groups.push({
        day,
        label: dayLabel(day, today, yesterday),
        rows: [row],
      });
    }
  }
  return groups;
}

export function fixableUse(row: RowLike, today: string): FixableUse | null {
  if (row.table_name !== "stock_movements" || row.action !== "use") {
    return null;
  }
  if (row.item_id === null) return null;
  // DB chỉ cho sửa hoặc hủy Ghi dùng trong ngày theo giờ Việt Nam.
  if (localDate(row.logged_at) !== today) return null;
  const data = asRecord(row.new_data);
  if (!data) return null;
  if (typeof data.id !== "string" || !data.id) return null;
  if (data.voided === true) return null;
  if (
    typeof data.qty !== "number" ||
    !Number.isFinite(data.qty) ||
    data.qty <= 0
  ) {
    return null;
  }
  return { id: data.id, itemId: row.item_id, qty: data.qty };
}
