import { describe, expect, it } from "vitest";
import type { Amount, Recipe, Step } from "../../recipes/types";
import { DIFFICULTY } from "../engine/config";
import { createGame, reduce } from "../engine/game";
import type {
  Cup,
  Difficulty,
  GameAction,
  GameState,
  PerformedStep,
} from "../engine/types";
import {
  dropTea,
  lineStart,
  pendingAction,
  shownTarget,
  targetValue,
  teaPlan,
} from "./pour";

const ml = (n: number): Amount => ({ n, unit: "ml" });

/** Ca có một món hư cấu với các bước cho trước, đã lấy ly. */
function game(steps: Step[], difficulty: Difficulty = "vua"): GameState {
  const recipe: Recipe = {
    id: "t",
    name: "Trà Thử",
    group: "Thử",
    sort: 1,
    sizes: ["M"],
    sugars: [100],
    ices: ["it"],
    addons: false,
    steps: [{ kind: "cup" }, ...steps],
    notes: [],
  };
  let s = createGame({
    config: { ...DIFFICULTY[difficulty], addonRate: 0, specialEvery: 1000 },
    recipes: [recipe],
    toppingDoses: [],
    characterIds: { regular: ["meo1"], special: [] },
    seed: 7,
  });
  s = reduce(s, { type: "tick", ms: 1000 });
  const o = s.orders[0];
  s = reduce(s, { type: "takeOrder", customerId: o.customerId });
  return reduce(s, { type: "takeCup", size: "M", orderId: o.id });
}
const run = (s: GameState, ...as: GameAction[]) => as.reduce(reduce, s);

const A: Step = {
  kind: "pour",
  item: "hong_tra_co",
  amount: ml(200),
  into: "pitcher",
};
const B: Step = {
  kind: "pour",
  item: "hong_tra_khong",
  amount: ml(100),
  into: "pitcher",
};

describe("teaPlan", () => {
  it("bước ghi ml vào ca: múc bằng ca riêng", () => {
    const s = game([A, B, { kind: "transfer" }]);
    expect(teaPlan(s, "hong_tra_khong")).toEqual({
      mode: "ml",
      into: "pitcher",
      mix: false,
      target: ml(100),
    });
  });

  it("bước ghi vạch hoặc đầy ly: rót theo Vạch ly", () => {
    const s = game([
      { kind: "pour", item: "olong_co", amount: { mark: 500 } },
      { kind: "pour", item: "olong_khong", amount: { full: true } },
    ]);
    expect(teaPlan(s, "olong_co")).toEqual({
      mode: "line",
      into: "cup",
      mix: false,
      target: { mark: 500 },
    });
    expect(teaPlan(s, "olong_khong")?.target).toEqual({ full: true });
  });

  it("trà sai: đong cùng kiểu với bước trà đang chờ, không lộ vạch đích", () => {
    const line = game([
      { kind: "pour", item: "olong_co", amount: { full: true } },
    ]);
    expect(teaPlan(line, "bi_dao")).toEqual({
      mode: "line",
      into: "cup",
      mix: false,
    });
    const jug = game([A, { kind: "transfer" }]);
    expect(teaPlan(jug, "bi_dao")).toEqual({
      mode: "ml",
      into: "pitcher",
      mix: false,
    });
    expect(teaPlan(game([{ kind: "seal" }]), "bi_dao")).toEqual({
      mode: "ml",
      into: "pitcher",
      mix: false,
    });
  });

  it("món khuấy trong ca, hoặc ca chung đã có đồ: trà vào ca chung", () => {
    const stirred = game([
      A,
      { kind: "stir", into: "pitcher" },
      { kind: "transfer" },
    ]);
    expect(teaPlan(stirred, "hong_tra_co")?.mix).toBe(true);
    // Khuấy của lượt ca sau không kéo lượt này vào ca chung.
    const later = game([
      A,
      { kind: "transfer" },
      B,
      { kind: "stir", into: "pitcher" },
      { kind: "transfer" },
    ]);
    expect(teaPlan(later, "hong_tra_co")?.mix).toBe(false);
    const filled = run(
      game([
        { kind: "pour", item: "kem_beo", amount: ml(30), into: "pitcher" },
        A,
        { kind: "transfer" },
      ]),
      { type: "pour", item: "kem_beo", amount: ml(30), into: "pitcher" }
    );
    expect(teaPlan(filled, "hong_tra_co")?.mix).toBe(true);
  });

  it("chưa có ly hoặc ly đã ép: không múc", () => {
    const s = game([A, { kind: "transfer" }]);
    expect(
      teaPlan({ ...s, selectedCupId: undefined }, "hong_tra_co")
    ).toBeUndefined();
    expect(teaPlan(run(s, { type: "seal" }), "hong_tra_co")).toBeUndefined();
  });
});

describe("vạch đích", () => {
  it("đổi mọi kiểu lượng ra số; Khó không hiện", () => {
    expect(targetValue(undefined, "M")).toBeUndefined();
    expect(targetValue(ml(150), "M")).toBe(150);
    expect(targetValue({ mark: 500 }, "L")).toBe(500);
    expect(targetValue({ full: true }, "L")).toBe(1000);
    expect(shownTarget(game([A], "vua"), ml(150), "M")).toBe(150);
    expect(shownTarget(game([A], "kho"), ml(150), "M")).toBeUndefined();
  });
});

describe("pendingAction", () => {
  it("chỉ hiện khi khuấy/dầm/lắc là bước kế", () => {
    const s = game([
      { kind: "muddle" },
      A,
      { kind: "stir", into: "pitcher" },
      { kind: "transfer" },
      { kind: "shake" },
    ]);
    expect(pendingAction(s)).toEqual({ kind: "muddle" });
    const s2 = run(s, { type: "muddle" });
    expect(pendingAction(s2)).toBeUndefined();
    const s3 = run(s2, {
      type: "pour",
      item: "hong_tra_co",
      amount: ml(200),
      into: "pitcher",
    });
    expect(pendingAction(s3)).toEqual({ kind: "stir", into: "pitcher" });
    const s4 = run(s3, { type: "stir", into: "pitcher" }, { type: "transfer" });
    expect(pendingAction(s4)).toEqual({ kind: "shake" });
    expect(pendingAction(run(s4, { type: "shake" }))).toBeUndefined();
  });
});

describe("lineStart", () => {
  const cup = (done: Omit<PerformedStep, "at">[]): Cup => ({
    id: "k",
    size: "M",
    orderId: "o",
    done: done.map((d) => ({ ...d, at: 0 })),
    pitcher: [],
    sealed: false,
  });

  it("cộng những gì đã có trong ly; vạch là mực nước, không cộng dồn", () => {
    expect(lineStart(cup([]))).toBe(0);
    expect(
      lineStart(
        cup([
          { kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } },
          { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
        ])
      )
    ).toBe(70);
    expect(
      lineStart(
        cup([
          { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
          { kind: "pour", item: "olong_co", amount: { mark: 500 } },
        ]),
        { full: true }
      )
    ).toBe(500);
  });

  it("ca chung chỉ tính khi đã đổ vào ly; ca riêng tính ngay", () => {
    const inJug = { kind: "pour", item: "sua_tuoi", into: "pitcher" } as const;
    expect(lineStart(cup([{ ...inJug, amount: ml(200) }]))).toBe(0);
    expect(
      lineStart(cup([{ ...inJug, amount: ml(200) }, { kind: "transfer" }]))
    ).toBe(200);
    expect(lineStart(cup([{ ...inJug, amount: ml(200), direct: true }]))).toBe(
      200
    );
  });

  it("luôn còn chỗ để rót tới vạch đích", () => {
    const c = cup([{ kind: "pour", item: "sua_tuoi", amount: ml(600) }]);
    expect(lineStart(c, { mark: 300 })).toBe(250);
    expect(lineStart(c, { mark: 30 })).toBe(0);
    expect(
      lineStart(
        cup([{ kind: "pour", item: "sua_tuoi", amount: { full: true } }])
      )
    ).toBe(650);
  });
});

describe("dropTea (thả ca riêng)", () => {
  const stir: Step = { kind: "stir", into: "pitcher" };
  const pour = (item: "hong_tra_co" | "hong_tra_khong", n: number) => ({
    type: "pour",
    item,
    amount: ml(n),
    into: "pitcher",
  });

  it("thả ra ngoài hoặc ca rỗng: không đổ", () => {
    const s = game([A, { kind: "transfer" }]);
    expect(dropTea(s, "hong_tra_co", 200, undefined)).toEqual([]);
    expect(dropTea(s, "hong_tra_co", 4, "cup")).toEqual([]);
    // Món không trộn: đặt lên ca chung cũng không đổ.
    expect(dropTea(s, "hong_tra_co", 200, "pitcher")).toEqual([]);
  });

  it("món không trộn: đổ thẳng ca riêng vào ly, làm tròn 10 ml", () => {
    const s = game([A, B, { kind: "transfer" }]);
    expect(dropTea(s, "hong_tra_co", 203, "cup")).toEqual([
      { ...pour("hong_tra_co", 200), direct: true },
    ]);
  });

  it("món phải khuấy trong ca: vào ca chung, chưa đổ ca vào ly", () => {
    const s = game([A, stir, { kind: "transfer" }]);
    for (const at of ["cup", "pitcher"] as const)
      expect(dropTea(s, "hong_tra_co", 200, at)).toEqual([
        pour("hong_tra_co", 200),
      ]);
  });

  it("ca chung đã có đồ và bước kế là đổ ca: thả lên ly thì đổ cả ca", () => {
    const sauce = { item: "kem_beo", amount: ml(30), into: "pitcher" } as const;
    const s = run(game([{ kind: "pour", ...sauce }, A, { kind: "transfer" }]), {
      type: "pour",
      ...sauce,
    });
    expect(dropTea(s, "hong_tra_co", 200, "cup")).toEqual([
      pour("hong_tra_co", 200),
      { type: "transfer" },
    ]);
  });

  it("đổi sang ly đong theo vạch: ca ml không đổ được", () => {
    const s = game([
      { kind: "pour", item: "hong_tra_co", amount: { full: true } },
    ]);
    expect(dropTea(s, "hong_tra_co", 200, "cup")).toEqual([]);
  });
});
