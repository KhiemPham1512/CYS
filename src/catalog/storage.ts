import type { Json } from "../lib/database.types";

export type StoragePlace = "room" | "cool" | "frozen";
export type StorageState = "open" | "sealed";

export const STORAGE_PLACES: {
  key: StoragePlace;
  label: string;
  temp: string;
}[] = [
  { key: "room", label: "Nhiệt độ thường", temp: "22°C" },
  { key: "cool", label: "Tủ mát", temp: "0–6°C" },
  { key: "frozen", label: "Tủ đông", temp: "−18°C" },
];

export const STORAGE_STATES: { key: StorageState; label: string }[] = [
  { key: "open", label: "Đã khui" },
  { key: "sealed", label: "Chưa khui" },
];

export type ItemStorage = {
  usage?: string;
  note?: string;
  open?: Partial<Record<StoragePlace, string>>;
  sealed?: Partial<Record<StoragePlace, string>>;
};

export type StorageForm = {
  usage: string;
  note: string;
  open: Record<StoragePlace, string>;
  sealed: Record<StoragePlace, string>;
};

export const MAX_STORAGE_CELL = 60;
export const MAX_STORAGE_TEXT = 300;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPlaceMap(
  raw: unknown
): Partial<Record<StoragePlace, string>> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Partial<Record<StoragePlace, string>> = {};
  let hasAny = false;
  for (const { key } of STORAGE_PLACES) {
    const val = raw[key];
    if (typeof val !== "string") continue;
    const trimmed = val.trim();
    if (!trimmed) continue;
    out[key] = trimmed;
    hasAny = true;
  }
  return hasAny ? out : undefined;
}

export function readStorage(raw: Json | null | undefined): ItemStorage {
  if (!isRecord(raw)) return {};
  const out: ItemStorage = {};

  if (typeof raw.usage === "string") {
    const usage = raw.usage.trim();
    if (usage) out.usage = usage;
  }
  if (typeof raw.note === "string") {
    const note = raw.note.trim();
    if (note) out.note = note;
  }

  const open = readPlaceMap(raw.open);
  if (open) out.open = open;

  const sealed = readPlaceMap(raw.sealed);
  if (sealed) out.sealed = sealed;

  return out;
}

export function hasStorage(s: ItemStorage): boolean {
  if (s.usage || s.note) return true;
  for (const { key: state } of STORAGE_STATES) {
    const map = s[state];
    if (!map) continue;
    for (const { key: place } of STORAGE_PLACES) {
      if (map[place]) return true;
    }
  }
  return false;
}

function emptyPlaceRecord(): Record<StoragePlace, string> {
  return { room: "", cool: "", frozen: "" };
}

export function emptyStorageForm(): StorageForm {
  return {
    usage: "",
    note: "",
    open: emptyPlaceRecord(),
    sealed: emptyPlaceRecord(),
  };
}

export function toStorageForm(s: ItemStorage): StorageForm {
  const form = emptyStorageForm();
  if (s.usage) form.usage = s.usage;
  if (s.note) form.note = s.note;
  for (const { key: state } of STORAGE_STATES) {
    const map = s[state];
    if (!map) continue;
    for (const { key: place } of STORAGE_PLACES) {
      const val = map[place];
      if (val) form[state][place] = val;
    }
  }
  return form;
}

function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function parseStorageForm(
  f: StorageForm
): { ok: true; value: ItemStorage } | { ok: false; error: string } {
  const usage = collapseSpaces(f.usage);
  const note = collapseSpaces(f.note);
  if (usage.length > MAX_STORAGE_TEXT || note.length > MAX_STORAGE_TEXT) {
    return { ok: false, error: "Lượng dùng, ghi chú tối đa 300 ký tự" };
  }

  const value: ItemStorage = {};
  if (usage) value.usage = usage;
  if (note) value.note = note;

  for (const { key: state } of STORAGE_STATES) {
    const map: Partial<Record<StoragePlace, string>> = {};
    let hasAny = false;
    for (const { key: place } of STORAGE_PLACES) {
      const cell = collapseSpaces(f[state][place]);
      if (cell.length > MAX_STORAGE_CELL) {
        return { ok: false, error: "Mỗi ô tối đa 60 ký tự" };
      }
      if (!cell) continue;
      map[place] = cell;
      hasAny = true;
    }
    if (hasAny) value[state] = map;
  }

  return { ok: true, value };
}

export function sameStorage(a: ItemStorage, b: ItemStorage): boolean {
  if ((a.usage ?? "") !== (b.usage ?? "")) return false;
  if ((a.note ?? "") !== (b.note ?? "")) return false;
  for (const { key: state } of STORAGE_STATES) {
    for (const { key: place } of STORAGE_PLACES) {
      if ((a[state]?.[place] ?? "") !== (b[state]?.[place] ?? "")) {
        return false;
      }
    }
  }
  return true;
}
