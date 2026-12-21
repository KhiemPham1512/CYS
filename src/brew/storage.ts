// Cài đặt, độ khó lần trước và kỷ lục của game, lưu riêng trên máy (không ghi lên máy chủ, spec §5.5, §5.8).
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AudioSettings } from "./audio";
import type { Difficulty, ShiftResult } from "./engine/types";

export type BrewSettings = AudioSettings & { vibrate: boolean };
export type Best = Partial<Record<Difficulty, number>>;
export type BrewPrefs = {
  settings: BrewSettings;
  difficulty: Difficulty;
  best: Best;
};

export const PREFS_KEY = "cys.brew.prefs";
export const DEFAULT_PREFS: BrewPrefs = {
  settings: { music: true, sfx: true, volume: 0.8, vibrate: true },
  difficulty: "de",
  best: {},
};
const LEVELS: Difficulty[] = ["de", "vua", "kho"];

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : {};
const bool = (x: unknown, d: boolean) => (typeof x === "boolean" ? x : d);

/** Đọc bản lưu; trường nào sai thì trường đó về mặc định (bản lưu cũ/hỏng không làm game lỗi). */
export function parsePrefs(raw: string | null): BrewPrefs {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {} // bản lưu không phải JSON: coi như chưa lưu, mọi trường về mặc định
  const o = obj(data);
  const s = obj(o.settings);
  const d = DEFAULT_PREFS.settings;
  const best: Best = {};
  const b = obj(o.best);
  for (const k of LEVELS) {
    const v = b[k];
    if (typeof v === "number" && Number.isFinite(v)) best[k] = v;
  }
  return {
    settings: {
      music: bool(s.music, d.music),
      sfx: bool(s.sfx, d.sfx),
      volume:
        typeof s.volume === "number" && Number.isFinite(s.volume)
          ? Math.min(1, Math.max(0, s.volume))
          : d.volume,
      vibrate: bool(s.vibrate, d.vibrate),
    },
    difficulty: LEVELS.includes(o.difficulty as Difficulty)
      ? (o.difficulty as Difficulty)
      : DEFAULT_PREFS.difficulty,
    best,
  };
}

/** Ghi kỷ lục nếu vượt kỷ lục cũ của độ khó đó (lần đầu: cần điểm dương). */
export function addResult(
  best: Best,
  r: Pick<ShiftResult, "difficulty" | "score">
): { best: Best; isNew: boolean } {
  const prev = best[r.difficulty];
  const isNew = r.score > (prev ?? 0);
  return { best: isNew ? { ...best, [r.difficulty]: r.score } : best, isNew };
}

type Storage = {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
};

export async function loadPrefs(
  storage: Storage = AsyncStorage
): Promise<BrewPrefs> {
  try {
    return parsePrefs(await storage.getItem(PREFS_KEY));
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function savePrefs(
  prefs: BrewPrefs,
  storage: Storage = AsyncStorage
): Promise<void> {
  try {
    await storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {} // bộ nhớ máy lỗi: lần sau dùng mặc định, không chặn game
}
