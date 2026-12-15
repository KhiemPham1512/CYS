import type {
  Json,
  ShelfLifeUnit,
  Tables,
  TablesInsert,
} from "../lib/database.types";
import { autoTracksInUse } from "../stock/expiry";
import { readUnits, unitKey, type ExtraUnit } from "../stock/qty";
import { compareItems } from "./sections";
import {
  emptyStorageForm,
  parseStorageForm,
  readStorage,
  toStorageForm,
  type StorageForm,
} from "./storage";

export type ItemFormValues = {
  name: string;
  name_zh: string;
  group_id: string;
  unit: string;
  unit_zh: string;
  case_size: string;
  shelf_life: string;
  shelf_life_unit: ShelfLifeUnit;
  shelf_life_from_receipt_days: string;
  shelf_life_after_open: string;
  shelf_life_after_open_unit: ShelfLifeUnit;
  track_mfg_date: boolean;
  track_in_use: boolean | null;
  record_by_percent: boolean;
  skip_count: boolean;
  storage: StorageForm;
  units: { name: string; size: string }[];
};

export function emptyForm(groupId = ""): ItemFormValues {
  return {
    name: "",
    name_zh: "",
    group_id: groupId,
    unit: "",
    unit_zh: "",
    case_size: "",
    shelf_life: "",
    shelf_life_unit: "month",
    shelf_life_from_receipt_days: "",
    shelf_life_after_open: "",
    shelf_life_after_open_unit: "day",
    track_mfg_date: false,
    track_in_use: null,
    record_by_percent: false,
    skip_count: false,
    storage: emptyStorageForm(),
    units: [],
  };
}

export function toFormValues(item: Tables<"items">): ItemFormValues {
  return {
    name: item.name,
    name_zh: item.name_zh ?? "",
    group_id: item.group_id,
    unit: item.unit,
    unit_zh: item.unit_zh ?? "",
    case_size: item.case_size === null ? "" : String(item.case_size),
    shelf_life: item.shelf_life === null ? "" : String(item.shelf_life),
    shelf_life_unit: item.shelf_life_unit,
    shelf_life_from_receipt_days:
      item.shelf_life_from_receipt_days === null
        ? ""
        : String(item.shelf_life_from_receipt_days),
    shelf_life_after_open:
      item.shelf_life_after_open === null
        ? ""
        : String(item.shelf_life_after_open),
    shelf_life_after_open_unit: item.shelf_life_after_open_unit,
    track_mfg_date: item.track_mfg_date,
    track_in_use: item.track_in_use,
    record_by_percent: item.record_by_percent,
    skip_count: item.skip_count,
    storage: toStorageForm(readStorage(item.storage)),
    units: readUnits(item.units).map((u) => ({
      name: u.name,
      size: String(u.size).replace(".", ","),
    })),
  };
}

export function inUseSwitchValue(v: ItemFormValues): boolean {
  if (v.track_in_use !== null) return v.track_in_use;
  const after = parseOptionalPositiveInt(v.shelf_life_after_open);
  return autoTracksInUse(
    after.ok ? after.value : null,
    v.shelf_life_after_open_unit
  );
}

function parseOptionalPositiveInt(raw: string): {
  ok: boolean;
  value: number | null;
} {
  const s = raw.trim();
  if (!s) return { ok: true, value: null };
  if (!/^\d+$/.test(s)) return { ok: false, value: null };
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n <= 0) return { ok: false, value: null };
  return { ok: true, value: n };
}

function parseUnits(
  rows: readonly { name: string; size: string }[],
  mainUnit: string
): { ok: true; value: ExtraUnit[] } | { ok: false; error: string } {
  const out: ExtraUnit[] = [];
  const mainKey = unitKey(mainUnit);
  const seen = new Set<string>();

  for (const row of rows) {
    const rawName = row.name.trim().replace(/\s+/g, " ");
    const rawSize = row.size.trim();
    if (!rawName && !rawSize) continue;

    if (out.length >= 3) {
      return { ok: false, error: "Tối đa 3 đơn vị khác" };
    }
    // Tên không chứa số hay ký tự biểu thức + % ( ) để parseQty tách đúng khỏi số lượng.
    if (!rawName || rawName.length > 12 || /[\d+%()]/.test(rawName)) {
      return { ok: false, error: "Đơn vị khác: tên 1–12 chữ, không có số" };
    }
    const key = unitKey(rawName);
    if (key === "t" || (mainKey !== "" && key === mainKey) || seen.has(key)) {
      return { ok: false, error: "Đơn vị khác: trùng tên" };
    }
    if (!/^\d+(?:[.,]\d+)?$/.test(rawSize)) {
      return { ok: false, error: "Đơn vị khác: số phải lớn hơn 0" };
    }
    const size = Number(rawSize.replace(",", "."));
    if (!Number.isFinite(size) || size <= 0 || size > 100000) {
      return {
        ok: false,
        error: "Đơn vị khác: số phải lớn hơn 0 và tối đa 100000",
      };
    }

    seen.add(key);
    out.push({ name: rawName, size });
  }

  return { ok: true, value: out };
}

export function parseItemForm(
  v: ItemFormValues
):
  | { ok: true; value: Omit<TablesInsert<"items">, "branch_id"> }
  | { ok: false; errors: Partial<Record<keyof ItemFormValues, string>> } {
  const errors: Partial<Record<keyof ItemFormValues, string>> = {};

  const name = v.name.trim();
  const name_zh = v.name_zh.trim() || null;
  const group_id = v.group_id.trim();
  const unit = v.unit.trim();
  const unit_zh = v.unit_zh.trim() || null;

  if (!name) errors.name = "Bắt buộc";
  if (!group_id) errors.group_id = "Bắt buộc";
  if (!unit) errors.unit = "Bắt buộc";

  const caseSize = parseOptionalPositiveInt(v.case_size);
  if (!caseSize.ok) errors.case_size = "Số nguyên lớn hơn 0";

  const shelfLife = parseOptionalPositiveInt(v.shelf_life);
  if (!shelfLife.ok) errors.shelf_life = "Số nguyên lớn hơn 0";

  const shelfLifeReceipt = parseOptionalPositiveInt(
    v.shelf_life_from_receipt_days
  );
  if (!shelfLifeReceipt.ok) {
    errors.shelf_life_from_receipt_days = "Số nguyên lớn hơn 0";
  }

  const shelfLifeOpen = parseOptionalPositiveInt(v.shelf_life_after_open);
  if (!shelfLifeOpen.ok) {
    errors.shelf_life_after_open = "Số nguyên lớn hơn 0";
  }

  const storage = parseStorageForm(v.storage);
  if (!storage.ok) {
    errors.storage = storage.error;
  }

  const units = parseUnits(v.units, unit);
  if (!units.ok) {
    errors.units = units.error;
  }

  if (Object.keys(errors).length > 0 || !storage.ok || !units.ok) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      name_zh,
      group_id,
      unit,
      unit_zh,
      case_size: caseSize.value,
      track_mfg_date: v.track_mfg_date,
      track_in_use: shelfLifeOpen.value === null ? null : v.track_in_use,
      shelf_life: shelfLife.value,
      shelf_life_unit: v.shelf_life_unit,
      shelf_life_from_receipt_days: shelfLifeReceipt.value,
      shelf_life_after_open: shelfLifeOpen.value,
      shelf_life_after_open_unit: v.shelf_life_after_open_unit,
      record_by_percent: v.record_by_percent,
      skip_count: v.skip_count,
      storage: storage.value as Json,
      units: units.value as Json,
    },
  };
}

// Loại in ở cột LOẠI của ảnh Xuất ảnh (khóa category/category_zh trong items.sheet); không có thì ảnh dùng tên Nhóm.
export type SheetCategory = { label: string; zh: string };
export type PlaceItem = Pick<
  Tables<"items">,
  "id" | "group_id" | "name" | "sort_order" | "is_hidden" | "sheet"
>;

const asObject = (json: unknown): Record<string, Json> =>
  typeof json === "object" && json !== null && !Array.isArray(json)
    ? { ...(json as Record<string, Json>) }
    : {};

export function categoryOf(sheet: unknown): SheetCategory | null {
  const s = asObject(sheet);
  if (typeof s.category !== "string" || !s.category) return null;
  return {
    label: s.category,
    zh: typeof s.category_zh === "string" ? s.category_zh : "",
  };
}

// Các món đang hiện cùng Nhóm theo thứ tự trên tờ, bỏ món đang sửa (để chọn "đứng sau món…").
// Món ẩn không in trên tờ nên không tính: hiện lại thì có thể đứng cùng số với món khác (xếp theo tên).
export function groupLine(
  items: readonly PlaceItem[],
  groupId: string,
  selfId: string | null
): PlaceItem[] {
  return items
    .filter((i) => i.group_id === groupId && i.id !== selfId && !i.is_hidden)
    .sort(compareItems);
}

// Món đứng ngay trước món này trong Nhóm (null = đầu Nhóm): vị trí hiện tại khi mở form sửa.
export function prevId(
  items: readonly PlaceItem[],
  item: PlaceItem
): string | null {
  const line = groupLine(items, item.group_id, item.id);
  return line.filter((i) => compareItems(i, item) < 0).pop()?.id ?? null;
}

export function groupCategories(
  items: readonly PlaceItem[],
  groupId: string
): SheetCategory[] {
  const out: SheetCategory[] = [];
  for (const i of groupLine(items, groupId, null)) {
    const c = categoryOf(i.sheet);
    if (c && !out.some((o) => o.label === c.label)) out.push(c);
  }
  return out;
}

export function withCategory(
  sheet: unknown,
  cat: SheetCategory | null
): Record<string, Json> {
  const s = asObject(sheet);
  delete s.category;
  delete s.category_zh;
  if (cat) {
    s.category = cat.label;
    if (cat.zh) s.category_zh = cat.zh;
  }
  return s;
}

const inCategory = (i: PlaceItem, cat: SheetCategory | null) =>
  !cat || categoryOf(i.sheet)?.label === cat.label;

// Mặc định đứng sau món cuối của loại; loại chưa có món (loại mới) hoặc theo tên Nhóm thì cuối Nhóm.
export function defaultAfter(
  line: readonly PlaceItem[],
  cat: SheetCategory | null
): string | null {
  const inCat = line.filter((i) => inCategory(i, cat));
  return (inCat[inCat.length - 1] ?? line[line.length - 1])?.id ?? null;
}

// Chỗ được chọn "đứng sau": trong loại đã chọn; theo tên Nhóm / Loại mới thì món không loại hoặc món cuối mỗi loại,
// vì ảnh chỉ gộp các món liền nhau cùng loại (chen vào giữa sẽ tách một loại thành hai ô).
export function placeSpots(
  line: readonly PlaceItem[],
  cat: SheetCategory | null
): PlaceItem[] {
  if (cat) return line.filter((i) => inCategory(i, cat));
  return line.filter((i, k) => {
    const c = categoryOf(i.sheet)?.label;
    return !c || categoryOf(line[k + 1]?.sheet)?.label !== c;
  });
}

// Món đứng ngay trước món đầu tiên của loại (null = đầu Nhóm): chọn "Đứng đầu loại".
export function startOfCategoryAfter(
  line: readonly PlaceItem[],
  cat: SheetCategory | null
): string | null {
  const first = line.findIndex((i) => inCategory(i, cat));
  return first > 0 ? line[first - 1].id : null;
}

// Thứ tự cách nhau SORT_GAP (migration 20261211110000) để chen món vào giữa mà không phải dời món khác.
export const SORT_GAP = 1024;

export function sortOrderAfter(
  line: readonly PlaceItem[],
  afterId: string | null
): number {
  const found = line.findIndex((i) => i.id === afterId);
  // Món đứng trước vừa bị xóa/ẩn ở máy khác: về cuối Nhóm, không nhảy lên đầu.
  const idx = afterId === null ? -1 : found >= 0 ? found : line.length - 1;
  const prev = idx >= 0 ? line[idx].sort_order : null;
  const next = line[idx + 1]?.sort_order;
  if (prev === null) return next === undefined ? SORT_GAP : next - SORT_GAP;
  if (next === undefined) return prev + SORT_GAP;
  // shortcut: chen quá ~10 lần đúng một chỗ thì hết số ở giữa, món đứng cùng số món trước (xếp theo tên); khi gặp thì giãn lại thứ tự cả Nhóm.
  return Math.floor((prev + next) / 2);
}

export const sameCategory = (
  a: SheetCategory | null,
  b: SheetCategory | null
): boolean =>
  (a?.label ?? null) === (b?.label ?? null) && (a?.zh ?? "") === (b?.zh ?? "");
