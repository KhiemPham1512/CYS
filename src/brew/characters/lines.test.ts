import { describe, expect, it } from "vitest";
import type { Situation } from "../engine/types";
import { LINES } from "./lines";
import { ROSTER } from "./roster";

const SITUATIONS: Situation[] = [
  "arrive",
  "order",
  "waitLong",
  "happy",
  "wrong",
  "leave",
];

describe("dàn khách", () => {
  it("không trùng id, có đúng 7 khách đặc biệt", () => {
    const ids = ROSTER.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ROSTER.filter((c) => c.special)).toHaveLength(7);
  });

  it("tiếng kêu khớp loài", () => {
    for (const c of ROSTER)
      expect(c.voice).toBe(c.species === "cat" ? "meow" : "woof");
  });
});

describe("thoại", () => {
  it("mỗi khách có thoại, không thừa id lạ", () => {
    expect(Object.keys(LINES).sort()).toEqual(ROSTER.map((c) => c.id).sort());
  });

  it.each(ROSTER.map((c) => c.id))("%s: đủ 6 tình huống, 2–3 câu", (id) => {
    for (const s of SITUATIONS) {
      const lines = LINES[id][s];
      expect(lines.length, `${id}.${s}`).toBeGreaterThanOrEqual(2);
      expect(lines.length, `${id}.${s}`).toBeLessThanOrEqual(3);
      expect(new Set(lines).size, `${id}.${s} trùng câu`).toBe(lines.length);
    }
  });

  it.each(ROSTER.map((c) => c.id))(
    "%s: câu gọi món có {mon}, chỉ ở đó",
    (id) => {
      for (const s of SITUATIONS)
        for (const line of LINES[id][s])
          expect(line.includes("{mon}"), `${id}.${s}: ${line}`).toBe(
            s === "order"
          );
    }
  );

  it.each(ROSTER.map((c) => c.id))(
    "%s: câu ≤ 70 ký tự, không gạch dài",
    (id) => {
      for (const s of SITUATIONS)
        for (const line of LINES[id][s]) {
          expect(line.length, `${id}.${s}: ${line}`).toBeLessThanOrEqual(70);
          expect(line.trim(), line).toBe(line);
          expect(/[—–]/.test(line), line).toBe(false);
        }
    }
  );
});
