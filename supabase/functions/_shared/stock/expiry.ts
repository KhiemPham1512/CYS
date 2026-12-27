import type { ShelfLifeUnit, Tables } from "../lib/database.types.ts";
import type { Lot } from "./ledger.ts";

export type ExpiryItem = Pick<
  Tables<"items">,
  | "shelf_life"
  | "shelf_life_unit"
  | "shelf_life_from_receipt_days"
  | "shelf_life_after_open"
  | "shelf_life_after_open_unit"
>;

const DAY_MS = 86_400_000;
const toUtc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// Cộng ngày, hoặc tháng theo lịch (ngày 31 + 1 tháng = ngày cuối của tháng đích).
export function addDuration(
  iso: string,
  amount: number,
  unit: "day" | "month"
): string {
  if (unit === "day") return toIso(toUtc(iso) + amount * DAY_MS);
  const d = new Date(toUtc(iso));
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + amount);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

// Ngày cuối còn dùng được: hạn tính cả ngày bắt đầu, nên "30 ngày" từ 18/11 là hết ngày 17/12.
// Hạn theo tháng giữ nguyên quy tắc lịch (15/10 + 6 tháng = 15/04).
export function lastDay(
  iso: string,
  amount: number,
  unit: "day" | "month"
): string {
  return unit === "day"
    ? addDuration(iso, amount - 1, "day")
    : addDuration(iso, amount, "month");
}

// Hạn của Lô = ngày sớm hơn giữa "Ngày sản xuất + Thời hạn sử dụng" và "ngày vào kho + hạn từ ngày nhập".
// shortcut: Lô có Ngày sản xuất không biết ngày vào kho (sổ chỉ giữ ngày vào kho cho phần chưa có ngày),
// nên quy tắc "từ ngày nhập" chỉ áp khi Lô có enteredOn.
export function lotExpiry(lot: Lot, item: ExpiryItem): string | null {
  const candidates: string[] = [];
  if (lot.mfgDate && item.shelf_life)
    candidates.push(
      lastDay(lot.mfgDate, item.shelf_life, item.shelf_life_unit)
    );
  if (lot.enteredOn && item.shelf_life_from_receipt_days)
    candidates.push(
      lastDay(lot.enteredOn, item.shelf_life_from_receipt_days, "day")
    );
  return candidates.sort()[0] ?? null;
}

export const daysLeft = (until: string, today: string) =>
  Math.round((toUtc(until) - toUtc(today)) / DAY_MS);

// Gần hết: còn ≤ 3 ngày; món hạn tính theo tháng thì ≤ 7 ngày (user chốt 08/12/2026).
const soonWithin = (unit: ShelfLifeUnit) => (unit === "month" ? 7 : 3);

// Đỏ: quá hạn. Vàng: trong mốc Gần hết. null: còn xa hoặc không rõ hạn.
export function expiryTone(
  until: string | null,
  unit: ShelfLifeUnit,
  today: string
): "red" | "amber" | null {
  if (until === null) return null;
  const d = daysLeft(until, today);
  if (d < 0) return "red";
  return d <= soonWithin(unit) ? "amber" : null;
}

// Đơn vị của quy tắc cho ra hạn Lô, để chọn mốc Gần hết: NSX + Thời hạn sử dụng theo tháng thì "month";
// hạn từ ngày nhập (luôn theo ngày) về sớm hơn, hoặc Lô không có NSX, thì "day".
export function lotExpiryUnit(lot: Lot, item: ExpiryItem): ShelfLifeUnit {
  const mfgExpiry =
    lot.mfgDate && item.shelf_life
      ? lastDay(lot.mfgDate, item.shelf_life, item.shelf_life_unit)
      : null;
  return mfgExpiry !== null && mfgExpiry === lotExpiry(lot, item)
    ? item.shelf_life_unit
    : "day";
}

type Dated = { until: string | null; unit: ShelfLifeUnit };

// Ba tab của Hạn dùng. Hết hạn và Gần hết gồm cả Lô (theo NSX/ngày vào kho) lẫn Đang dùng; tab Đang dùng là mọi
// dòng đang mở. Xếp theo hạn gần nhất trước, dòng không rõ hạn xếp cuối.
export function expiryTabs<T extends Dated>(
  lots: T[],
  inUse: T[],
  today: string
): { expired: T[]; soon: T[]; inUse: T[] } {
  const byUntil = (a: T, b: T) =>
    (a.until ?? "9999").localeCompare(b.until ?? "9999");
  const all = [...lots, ...inUse].sort(byUntil);
  return {
    expired: all.filter((r) => expiryTone(r.until, r.unit, today) === "red"),
    soon: all.filter((r) => expiryTone(r.until, r.unit, today) === "amber"),
    inUse: [...inUse].sort(byUntil),
  };
}

export function daysLabel(until: string, today: string): string {
  const d = daysLeft(until, today);
  if (d < 0) return `Quá ${-d} ngày`;
  return d === 0 ? "Hết hôm nay" : `Còn ${d} ngày`;
}

// "01/12 → 05/12"; ngày hết sang năm khác thì kèm năm.
export function rangeText(from: string, until: string): string {
  const end =
    until.slice(0, 4) === from.slice(0, 4)
      ? formatDayMonth(until)
      : `${formatDayMonth(until)}/${until.slice(0, 4)}`;
  return `${formatDayMonth(from)} → ${end}`;
}

// "28/10" (bỏ năm).
export function formatDayMonth(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
}

// Ngày sản xuất viết tắt "28/10"; chỉ giữ năm khi hạn dùng sang năm khác (món hạn dài).
export function formatMfg(mfgDate: string, item: ExpiryItem): string {
  const expiry = item.shelf_life
    ? lastDay(mfgDate, item.shelf_life, item.shelf_life_unit)
    : null;
  const short = formatDayMonth(mfgDate);
  return expiry && expiry.slice(0, 4) !== mfgDate.slice(0, 4)
    ? `${short}/${mfgDate.slice(0, 4)}`
    : short;
}

// Món có Ngày sản xuất trên giao diện: món theo dõi hoặc có Thời hạn sử dụng. Món không hạn (nhóm Đóng gói) thì ẩn.
export function usesMfgDate(
  item: Pick<Tables<"items">, "track_mfg_date" | "shelf_life">
): boolean {
  return item.track_mfg_date || item.shelf_life !== null;
}

export function needsMfgDate(
  item: Pick<
    Tables<"items">,
    "track_mfg_date" | "shelf_life" | "shelf_life_unit"
  >
): boolean {
  return (
    item.track_mfg_date ||
    (item.shelf_life !== null && item.shelf_life_unit === "day")
  );
}

// Các Lô của một món đã quá hạn (hạn trước hôm nay).
export function expiredLots(
  lots: Lot[],
  item: ExpiryItem,
  today: string
): Lot[] {
  return lots.filter((l) => {
    const expiry = lotExpiry(l, item);
    return expiry !== null && expiry < today;
  });
}

// Quy tắc tự động: chỉ món có hạn sau khui dài (> 7 ngày; tháng luôn dài hơn) mới vào Đang dùng.
// shortcut: mốc 7 ngày cố định theo ticket #10; Quản trị có thể ghi đè từng món bằng track_in_use.
export function autoTracksInUse(
  after: number | null,
  unit: ShelfLifeUnit
): boolean {
  return Boolean(after && (unit === "month" || after > 7));
}

// Món vào Đang dùng khi có hạn sau khui và (track_in_use bật, hoặc để null thì theo quy tắc tự động).
export function tracksInUse(
  item: ExpiryItem & { track_in_use?: boolean | null }
): boolean {
  if (!item.shelf_life_after_open) return false;
  return (
    item.track_in_use ??
    autoTracksInUse(item.shelf_life_after_open, item.shelf_life_after_open_unit)
  );
}

export function inUseExpiry(openedOn: string, item: ExpiryItem): string | null {
  return item.shelf_life_after_open
    ? lastDay(
        openedOn,
        item.shelf_life_after_open,
        item.shelf_life_after_open_unit
      )
    : null;
}

// Câu báo sau Ghi dùng món Đang dùng: "Đã dùng Sữa đặc · 12/12 → 10/01/2027".
export function inUseNotice(
  item: ExpiryItem & { name: string },
  openedOn: string
): string | null {
  const until = inUseExpiry(openedOn, item);
  return until ? `Đã dùng ${item.name} · ${rangeText(openedOn, until)}` : null;
}

// Kiểm kho đếm ít hơn sổ = đã dùng: món có hạn sau khui dài vào Đang dùng (như Ghi dùng, mỗi món một đơn vị).
export function openedByCount(
  rows: { item_id: string; qty: number; expected_qty: number }[],
  items: Map<string, ExpiryItem & { track_in_use?: boolean | null }>
): string[] {
  return rows
    .filter((r) => r.qty < r.expected_qty)
    .map((r) => r.item_id)
    .filter((id) => {
      const it = items.get(id);
      return it ? tracksInUse(it) : false;
    });
}

// Khóa và nhãn của một Lô khi chọn Lô (Trả hàng hư, Ngày sản xuất).
export const lotKey = (lot: Lot) => lot.mfgDate ?? `u:${lot.enteredOn ?? ""}`;
export const lotLabel = (
  lot: Lot,
  item: ExpiryItem & Pick<Tables<"items">, "track_mfg_date">
) =>
  !usesMfgDate(item)
    ? `Vào kho ${formatDayMonth(lot.enteredOn ?? lot.mfgDate ?? "")}` // món không có hạn: không nói NSX
    : lot.mfgDate
      ? `NSX ${formatMfg(lot.mfgDate, item)}`
      : `Chưa có NSX${lot.enteredOn ? ` (vào kho ${formatDayMonth(lot.enteredOn)})` : ""}`;
