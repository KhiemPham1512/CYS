import { describe, expect, it } from "vitest";
import { makeRng, shuffle } from "./rng";
import { compareAmount, starsFor, stepMatches } from "./scoring";

describe("rng", () => {
  it("cùng seed ra cùng dãy, giá trị trong [0, 1)", () => {
    const a = makeRng(42);
    const b = makeRng(42);
    const xs = Array.from({ length: 50 }, () => a.next());
    expect(Array.from({ length: 50 }, () => b.next())).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Set(xs).size).toBe(50);
  });

  it("shuffle giữ đủ phần tử", () => {
    expect(shuffle(makeRng(1), [1, 2, 3, 4, 5]).sort()).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });
});

describe("compareAmount", () => {
  const tol = 0.1;
  it("cùng đơn vị: trong sai số ok, ≤ 2× off, hơn là wrong", () => {
    const e = { n: 100, unit: "ml" } as const;
    expect(compareAmount(e, { n: 110, unit: "ml" }, tol, "M")).toBe("ok");
    expect(compareAmount(e, { n: 85, unit: "ml" }, tol, "M")).toBe("off");
    expect(compareAmount(e, { n: 79, unit: "ml" }, tol, "M")).toBe("wrong");
  });

  it("cc lệch ≤ 2 là off thay vì wrong; đơn vị khác không đổi", () => {
    expect(
      compareAmount({ n: 5, unit: "cc" }, { n: 7, unit: "cc" }, tol, "M")
    ).toBe("off");
    expect(
      compareAmount({ n: 20, unit: "cc" }, { n: 21, unit: "cc" }, 0.05, "M")
    ).toBe("ok");
    expect(
      compareAmount({ n: 20, unit: "cc" }, { n: 22, unit: "cc" }, 0.05, "M")
    ).toBe("off");
    expect(
      compareAmount({ n: 20, unit: "cc" }, { n: 23, unit: "cc" }, 0.05, "M")
    ).toBe("wrong");
    expect(
      compareAmount({ n: 5, unit: "ml" }, { n: 7, unit: "ml" }, tol, "M")
    ).toBe("wrong");
  });

  it("khác đơn vị hoặc khác loại là wrong", () => {
    expect(
      compareAmount({ n: 30, unit: "cc" }, { n: 30, unit: "ml" }, tol, "M")
    ).toBe("wrong");
    expect(compareAmount({ mark: 500 }, { n: 500, unit: "ml" }, tol, "M")).toBe(
      "wrong"
    );
    expect(compareAmount({ n: 1, unit: "va" }, undefined, tol, "M")).toBe(
      "wrong"
    );
  });

  it("đầy ly = vạch đầy của size", () => {
    expect(compareAmount({ full: true }, { mark: 700 }, tol, "M")).toBe("ok");
    expect(compareAmount({ full: true }, { mark: 700 }, tol, "L")).toBe(
      "wrong"
    );
    expect(compareAmount({ mark: 950 }, { full: true }, tol, "L")).toBe("ok");
  });

  it("bước không có lượng luôn ok", () => {
    expect(compareAmount(undefined, undefined, tol, "M")).toBe("ok");
  });
});

describe("stepMatches", () => {
  it("so loại, nguyên liệu, nắp, đích; bước không ghi nguyên liệu nhận mọi thứ", () => {
    expect(
      stepMatches({ kind: "ice" }, { kind: "ice", item: "da", at: 0 })
    ).toBe(true);
    expect(
      stepMatches(
        { kind: "topping", item: "hat_e" },
        { kind: "topping", item: "thach_q", at: 0 }
      )
    ).toBe(false);
    expect(
      stepMatches(
        { kind: "pour", item: "olong_co", into: "pitcher" },
        { kind: "pour", item: "olong_co", into: "cup", at: 0 }
      )
    ).toBe(false);
    expect(
      stepMatches(
        { kind: "lid", lid: "cheese" },
        { kind: "lid", lid: "bang", at: 0 }
      )
    ).toBe(false);
  });
});

it("sao theo điểm", () => {
  expect(starsFor("de", 0)).toBe(0);
  expect(starsFor("de", 249)).toBe(0);
  expect(starsFor("de", 250)).toBe(1);
  expect(starsFor("vua", 1125)).toBe(2);
  expect(starsFor("kho", 2640)).toBe(3);
  expect(starsFor("de", 10_000)).toBe(3);
});
