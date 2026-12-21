import { describe, expect, it } from "vitest";
import { ROSTER } from "../../characters/roster";
import type { Mood } from "../../engine/types";
import { FALLBACK_LOOK, LOOKS, faceFor, lookFor, slotX } from "./looks";

describe("tạo hình khách 3D", () => {
  it("mọi khách trong dàn đều có tạo hình đúng loài", () => {
    for (const c of ROSTER) {
      expect(LOOKS[c.id], c.id).toBeDefined();
      expect(LOOKS[c.id].species, c.id).toBe(c.species);
    }
  });

  it("id lạ dùng tạo hình dự phòng", () => {
    expect(lookFor("khach")).toBe(FALLBACK_LOOK);
  });

  it("mỗi tâm trạng có nét mặt riêng", () => {
    const moods: Mood[] = [
      "calm",
      "happy",
      "impatient",
      "angry",
      "huh",
      "crying",
    ];
    const keys = moods.map((m) => JSON.stringify(faceFor(m)));
    expect(new Set(keys).size).toBe(moods.length);
    expect(faceFor("angry").brow).toBeGreaterThan(0);
    expect(faceFor("crying").tears).toBe(true);
  });

  it("các ô canh giữa quanh 0, cách nhau 1", () => {
    expect(slotX(0, 1)).toBe(0);
    expect([0, 1, 2].map((i) => slotX(i, 3))).toEqual([-1, 0, 1]);
    expect(slotX(1, 2) - slotX(0, 2)).toBe(1);
  });
});
