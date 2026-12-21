import { describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import {
  DEFAULT_PREFS,
  PREFS_KEY,
  addResult,
  loadPrefs,
  parsePrefs,
  savePrefs,
} from "./storage";

describe("đọc cài đặt game đã lưu", () => {
  it("chưa lưu gì hoặc hỏng thì về mặc định", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("không phải json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("[1,2]")).toEqual(DEFAULT_PREFS);
  });

  it("đọc lại đúng những gì đã lưu", () => {
    const prefs = {
      settings: { music: false, sfx: true, volume: 0.3, vibrate: false },
      difficulty: "kho",
      best: { de: 420, kho: 90 },
    };
    expect(parsePrefs(JSON.stringify(prefs))).toEqual(prefs);
  });

  it("từng trường sai thì chỉ trường đó về mặc định", () => {
    const p = parsePrefs(
      JSON.stringify({
        settings: { music: "có", sfx: false, volume: 7, vibrate: null },
        difficulty: "sieu_kho",
        best: { de: "nhiều", vua: 150, kho: Infinity, la: 5 },
      })
    );
    expect(p.settings).toEqual({
      music: DEFAULT_PREFS.settings.music,
      sfx: false,
      volume: 1, // kẹp vào 0..1
      vibrate: DEFAULT_PREFS.settings.vibrate,
    });
    expect(p.difficulty).toBe(DEFAULT_PREFS.difficulty);
    expect(p.best).toEqual({ vua: 150 });
  });
});

describe("kỷ lục theo độ khó", () => {
  it("lần đầu có điểm dương là kỷ lục mới", () => {
    expect(addResult({}, { difficulty: "de", score: 120 })).toEqual({
      best: { de: 120 },
      isNew: true,
    });
  });

  it("lần đầu điểm không dương thì chưa có kỷ lục", () => {
    expect(addResult({}, { difficulty: "de", score: 0 })).toEqual({
      best: {},
      isNew: false,
    });
  });

  it("chỉ ghi khi vượt kỷ lục cũ của đúng độ khó", () => {
    const best = { de: 300, vua: 200 };
    expect(addResult(best, { difficulty: "vua", score: 250 })).toEqual({
      best: { de: 300, vua: 250 },
      isNew: true,
    });
    expect(addResult(best, { difficulty: "de", score: 300 })).toEqual({
      best,
      isNew: false,
    });
  });
});

describe("lưu trên máy", () => {
  it("ghi rồi đọc lại qua một khóa cys.brew", async () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => void mem.set(k, v),
    };
    const prefs = { ...DEFAULT_PREFS, difficulty: "vua" as const };
    await savePrefs(prefs, storage);
    expect(PREFS_KEY.startsWith("cys.brew.")).toBe(true);
    expect([...mem.keys()]).toEqual([PREFS_KEY]);
    expect(await loadPrefs(storage)).toEqual(prefs);
  });

  it("bộ nhớ máy lỗi thì dùng mặc định, ghi lỗi thì bỏ qua", async () => {
    const broken = {
      getItem: async () => {
        throw new Error("x");
      },
      setItem: async () => {
        throw new Error("x");
      },
    };
    expect(await loadPrefs(broken)).toEqual(DEFAULT_PREFS);
    await expect(savePrefs(DEFAULT_PREFS, broken)).resolves.toBeUndefined();
  });
});
