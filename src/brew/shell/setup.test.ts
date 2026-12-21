import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { DEFAULT_TOPPING_LAYOUT } from "../../recipes/ingredients";
import { ROSTER } from "../characters/roster";
import { DIFFICULTY } from "../engine/config";
import { createGame } from "../engine/game";
import { PLAY_TRACKS, buildSetup, pickTrack, swapTiles } from "./setup";

describe("dựng một ca", () => {
  const data = { recipes: FIXTURE_RECIPES, toppingDoses: FIXTURE_DOSES };

  it("lấy thông số độ khó, dữ liệu, khay của Chi nhánh và seed", () => {
    const layout = swapTiles(DEFAULT_TOPPING_LAYOUT, 0, 8);
    const s = buildSetup("vua", data, layout, 42);
    expect(s.config).toBe(DIFFICULTY.vua);
    expect(s.recipes).toBe(FIXTURE_RECIPES);
    expect(s.toppingDoses).toBe(FIXTURE_DOSES);
    expect(s.toppingLayout).toEqual(layout);
    expect(s.seed).toBe(42);
    expect(() => createGame(s)).not.toThrow();
  });

  it("chia dàn khách thành thường và đặc biệt, không sót ai", () => {
    const { characterIds } = buildSetup("de", data, DEFAULT_TOPPING_LAYOUT, 1);
    const special = ROSTER.filter((c) => c.special).map((c) => c.id);
    expect(characterIds.special).toEqual(special);
    expect(characterIds.regular.length + special.length).toBe(ROSTER.length);
    expect(characterIds.regular.some((id) => special.includes(id))).toBe(false);
    expect(characterIds.regular.length).toBeGreaterThan(0);
  });
});

describe("đổi chỗ hai khay", () => {
  it("đổi đúng hai ô, giữ nguyên bản gốc", () => {
    const before = [...DEFAULT_TOPPING_LAYOUT];
    const out = swapTiles(DEFAULT_TOPPING_LAYOUT, 1, 4);
    expect(out[1]).toBe(before[4]);
    expect(out[4]).toBe(before[1]);
    expect(out.filter((_, i) => i !== 1 && i !== 4)).toEqual(
      before.filter((_, i) => i !== 1 && i !== 4)
    );
    expect(DEFAULT_TOPPING_LAYOUT).toEqual(before);
  });
});

describe("nhạc mỗi ca", () => {
  it("chọn một bài chơi theo seed, không dùng bài màn chờ/kết quả", () => {
    for (const seed of [0, 1, 7, 123456, 2 ** 31 - 1]) {
      expect(PLAY_TRACKS).toContain(pickTrack(seed));
    }
    expect(PLAY_TRACKS).not.toContain("splash");
    expect(PLAY_TRACKS).not.toContain("result");
  });
});
