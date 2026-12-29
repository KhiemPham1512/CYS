import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import type { IngredientId } from "../../recipes/ingredients";
import type {
  Amount,
  Recipe,
  ResolvedStep,
  ToppingDose,
} from "../../recipes/types";
import { DIFFICULTY, LEAVE_ANIM_MS, POINTS } from "./config";
import {
  createGame,
  doorFor,
  nextStep,
  reduce,
  settle,
  shiftResult,
} from "./game";
import { makeOptions } from "./orders";
import { makeRng } from "./rng";
import type {
  DifficultyConfig,
  GameAction,
  GameSetup,
  GameState,
  PenaltyReason,
} from "./types";

// Món hư cấu, lượng cố định (không phụ thuộc cách resolve chọn dòng `cases`).
const R: Recipe = {
  id: "t-a",
  name: "Trà Thử A",
  group: "Thử",
  sort: 1,
  sizes: ["M", "L"],
  sugars: [100, 50],
  ices: ["binhthuong", "it"],
  addons: false,
  steps: [
    { kind: "cup" },
    { kind: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
    { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
    { kind: "ice", amount: { mark: 500 } },
    {
      kind: "pour",
      item: "olong_co",
      amount: { n: 300, unit: "ml" },
      into: "pitcher",
    },
    { kind: "stir", into: "pitcher" },
    { kind: "transfer" },
    { kind: "seal" },
    { kind: "shake" },
  ],
  notes: [],
};

const GOOD: GameAction[] = [
  { type: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
  { type: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" }, into: "cup" },
  { type: "ice", amount: { mark: 500 } },
  {
    type: "pour",
    item: "olong_co",
    amount: { n: 300, unit: "ml" },
    into: "pitcher",
  },
  { type: "stir", into: "pitcher" },
  { type: "transfer" },
  { type: "seal" },
  { type: "shake" },
];

function setup(
  o: Partial<DifficultyConfig> = {},
  extra: Partial<GameSetup> = {}
): GameSetup {
  return {
    config: { ...DIFFICULTY.vua, addonRate: 0, specialEvery: 1000, ...o },
    recipes: [R],
    toppingDoses: [],
    characterIds: { regular: ["meo1", "cho1"], special: [] },
    seed: 7,
    ...extra,
  };
}

const run = (s: GameState, ...as: GameAction[]) =>
  as.reduce((acc, a) => reduce(acc, a), s);

/** Ca mới, khách đầu đã tới (lúc 1000 ms), đã nhận đơn và lấy ly đúng size. */
function withCup(
  o: Partial<DifficultyConfig> = {},
  extra: Partial<GameSetup> = {}
) {
  let s = run(createGame(setup(o, extra)), { type: "tick", ms: 1000 });
  const x = s.customers[0];
  const order = s.orders.find((k) => k.customerId === x.id)!;
  s = run(
    s,
    { type: "takeOrder", customerId: x.id },
    { type: "takeCup", size: order.options.size, orderId: order.id }
  );
  return { s, x, order, cupId: s.selectedCupId! };
}

const penalties = (s: GameState): PenaltyReason[] =>
  s.events.flatMap((e) => (e.type === "penalty" ? [e.reason] : []));

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

describe("ca vui: trọn một ly", () => {
  it("làm đủ bước đúng lượng rồi giao → cộng điểm, khách vui", () => {
    const { s: s0, x, cupId } = withCup();
    const s = run(s0, ...GOOD, { type: "serve", cupId, customerId: x.id });
    const speed = POINTS.speedMax; // giao ngay lúc khách tới;
    const points = POINTS.serve + 9 * POINTS.stepOk + speed;
    expect(s.events).toContainEqual({ type: "score", points, cupId });
    expect(penalties(s)).toEqual([]);
    expect(s.score).toBe(points);
    expect(s.served).toBe(1);
    expect(s.mistakes).toBe(0);
    expect(s.cups).toEqual([]);
    expect(s.customers[0]).toMatchObject({ state: "served", mood: "happy" });
  });

  it("khách đặc biệt boa gấp đôi", () => {
    const {
      s: s0,
      x,
      cupId,
    } = withCup(
      { specialEvery: 1 },
      { characterIds: { regular: ["meo1"], special: ["sao1"] } }
    );
    expect(x).toMatchObject({ special: true, characterId: "sao1" });
    const s = run(s0, ...GOOD, { type: "serve", cupId, customerId: x.id });
    const speed = POINTS.speedMax; // giao ngay lúc khách tới;
    expect(s.score).toBe(2 * (POINTS.serve + 9 * POINTS.stepOk + speed));
  });

  it("khách mất đi sau LEAVE_ANIM_MS cùng đơn", () => {
    const { s: s0, x, cupId } = withCup();
    let s = run(s0, ...GOOD, { type: "serve", cupId, customerId: x.id });
    s = run(s, { type: "tick", ms: LEAVE_ANIM_MS });
    expect(s.customers.some((k) => k.id === x.id)).toBe(false);
    expect(s.orders.some((o) => o.customerId === x.id)).toBe(false);
  });

  it("nextStep đi theo bước chưa làm", () => {
    const { s: s0, cupId } = withCup();
    expect(nextStep(s0, cupId)).toMatchObject({ kind: "topping" });
    const s = run(s0, GOOD[0]);
    expect(nextStep(s, cupId)).toMatchObject({ kind: "pour", item: "kem_beo" });
    expect(nextStep(s, "khong-co")).toBeUndefined();
  });

  it("ghi mọi thao tác vào cup.done; ca trà giữ phần rót vào ca tới lúc đổ", () => {
    const { s: s0, cupId } = withCup();
    let s = run(s0, ...GOOD.slice(0, 5));
    let cup = s.cups.find((k) => k.id === cupId)!;
    expect(cup.done.map((p) => p.kind)).toEqual([
      "cup",
      "topping",
      "pour",
      "ice",
      "pour",
      "stir",
    ]);
    expect(cup.pitcher.map((p) => p.kind)).toEqual(["pour", "stir"]);
    s = run(s, GOOD[5]);
    cup = s.cups.find((k) => k.id === cupId)!;
    expect(cup.pitcher).toEqual([]);
  });
});

describe("xác định và thuần", () => {
  const actions = (s: GameState): GameAction[] => {
    const x = s.customers[0];
    const o = s.orders[0];
    return [
      { type: "takeOrder", customerId: x.id },
      { type: "takeCup", size: o.options.size, orderId: o.id },
      ...GOOD,
      { type: "tick", ms: 20_000 },
    ];
  };

  it("cùng seed + cùng action → cùng state", () => {
    const run1 = () => {
      const s = run(createGame(setup({ maxCustomers: 3 })), {
        type: "tick",
        ms: 1000,
      });
      return run(s, ...actions(s));
    };
    expect(run1()).toEqual(run1());
  });

  it("seed khác → nhịp khách khác", () => {
    const a = run(createGame(setup({}, { seed: 1 })), {
      type: "tick",
      ms: 1000,
    });
    const b = run(createGame(setup({}, { seed: 2 })), {
      type: "tick",
      ms: 1000,
    });
    expect(a.nextArrivalAt).not.toBe(b.nextArrivalAt);
  });

  it("không sửa state đầu vào", () => {
    const s0 = deepFreeze(run(createGame(setup()), { type: "tick", ms: 1000 }));
    expect(() =>
      run(s0, ...actions(s0), { type: "tick", ms: 100_000 })
    ).not.toThrow();
  });

  it("events chỉ của action vừa rồi", () => {
    const { s } = withCup();
    expect(s.events).toEqual([{ type: "sfx", name: "stick" }]);
    expect(run(s, { type: "selectCup", cupId: s.cups[0].id }).events).toEqual(
      []
    );
  });
});

describe("mỗi lỗi bị trừ đúng lý do", () => {
  it("wrong_order: làm bước sau trước, vẫn ghi vào ly", () => {
    const { s: s0, cupId } = withCup();
    const s = run(s0, GOOD[1]);
    expect(penalties(s)).toEqual(["wrong_order"]);
    expect(s.events).toContainEqual({ type: "vibrate" });
    expect(s.score).toBe(-POINTS.penalty.wrong_order);
    expect(s.cups[0].done.at(-1)).toMatchObject({ item: "kem_beo" });
    expect(nextStep(s, cupId)).toMatchObject({ kind: "topping" });
  });

  it("wrong_item: nguyên liệu không có trong món", () => {
    const { s: s0 } = withCup();
    const s = run(s0, {
      type: "topping",
      item: "thach_q",
      amount: { n: 2, unit: "va" },
    });
    expect(penalties(s)).toEqual(["wrong_item"]);
    expect(s.cups[0].done.at(-1)).toMatchObject({ item: "thach_q" });
    expect(s.mistakes).toBe(1);
  });

  it("amount_off khi lệch quá 2× sai số; lệch vừa chỉ được ít điểm hơn", () => {
    const { s: s0 } = withCup(); // vua: tolerance 0.15
    const q0 = s0.cups[0].quality!;
    const pour = (n: number): GameAction => ({
      type: "pour",
      item: "kem_beo",
      amount: { n, unit: "cc" },
      into: "cup",
    });
    const base = run(s0, GOOD[0]);
    expect(penalties(run(base, pour(34)))).toEqual([]);
    expect(run(base, pour(34)).cups[0].quality).toBe(q0 + 2 * POINTS.stepOk);
    const off = run(base, pour(37));
    expect(penalties(off)).toEqual([]);
    expect(off.cups[0].quality).toBe(q0 + POINTS.stepOk + POINTS.stepOff);
    expect(penalties(run(base, pour(50)))).toEqual(["amount_off"]);
  });

  it("wrong_size: lấy ly sai size thì không có ly", () => {
    let s = run(createGame(setup()), { type: "tick", ms: 1000 });
    const o = s.orders[0];
    s = run(s, { type: "takeOrder", customerId: o.customerId });
    s = run(s, {
      type: "takeCup",
      size: o.options.size === "M" ? "L" : "M",
      orderId: o.id,
    });
    expect(penalties(s)).toEqual(["wrong_size"]);
    expect(s.cups).toEqual([]);
  });

  it("missing_step: giao ly dở → khách giận, mất ly, không cộng ly đúng", () => {
    const { s: s0, x, cupId } = withCup();
    const s = run(s0, GOOD[0], { type: "serve", cupId, customerId: x.id });
    expect(penalties(s)).toEqual(["missing_step"]);
    expect(s.served).toBe(0);
    expect(s.cups).toEqual([]);
    expect(s.customers[0]).toMatchObject({ state: "served", mood: "angry" });
  });

  it("wrong_customer: giao nhầm khách → khách ngơ ngác, ly còn", () => {
    const { s: s0, cupId } = withCup({ maxCustomers: 2 });
    let s = run(s0, { type: "tick", ms: 9000 });
    const other = s.customers.find((k) => k.state === "ordering")!;
    s = run(s, { type: "takeOrder", customerId: other.id });
    s = run(s, ...GOOD, { type: "serve", cupId, customerId: other.id });
    expect(penalties(s)).toEqual(["wrong_customer"]);
    expect(s.customers.find((k) => k.id === other.id)?.mood).toBe("huh");
    expect(s.cups.map((k) => k.id)).toEqual([cupId]);
  });

  it("customer_left: chờ hết kiên nhẫn → bỏ đi, rồi mất cùng ly dở", () => {
    const { s: s0, x } = withCup();
    let s = run(s0, {
      type: "tick",
      ms: 0.6 * DIFFICULTY.vua.patienceMs + 1000,
    });
    expect(s.customers[0].mood).toBe("impatient");
    expect(s.events).toContainEqual({
      type: "say",
      customerId: x.id,
      situation: "waitLong",
    });
    s = run(s, { type: "tick", ms: 0.4 * DIFFICULTY.vua.patienceMs });
    expect(penalties(s)).toEqual(["customer_left"]);
    expect(s.customers.find((k) => k.id === x.id)?.state).toBe("left");
    s = run(s, { type: "tick", ms: LEAVE_ANIM_MS });
    expect(s.customers.some((k) => k.id === x.id)).toBe(false);
    expect(s.cups).toEqual([]);
    expect(s.selectedCupId).toBeUndefined();
  });

  it("door_open + cửa đóng chặn thao tác (Khó)", () => {
    const { s: s0 } = withCup({
      ...DIFFICULTY.kho,
      addonRate: 0,
      specialEvery: 1000,
    });
    const blocked = run(s0, GOOD[0]);
    expect(penalties(blocked)).toEqual([]);
    expect(blocked.events).toContainEqual({ type: "sfx", name: "door" });
    expect(blocked.cups[0].done).toHaveLength(1);
    // hat_e ở ô 7 của DEFAULT_TOPPING_LAYOUT
    let s = run(s0, { type: "door", door: "nap_khay_7", open: true }, GOOD[0]);
    expect(s.cups[0].done).toHaveLength(2);
    expect(penalties(s)).toEqual([]);
    s = run(s, { type: "tick", ms: 9000 });
    expect(penalties(s)).toEqual(["door_open"]);
    s = run(
      s,
      { type: "door", door: "nap_khay_7", open: false },
      { type: "tick", ms: 9000 }
    );
    expect(penalties(s)).toEqual([]);
  });

  it("tủ trà cửa kéo 2 cánh: thùng nửa trái/phải lấy qua cánh đó, nước lọc để ngoài tủ", () => {
    const { s } = withCup(DIFFICULTY.kho);
    for (const id of [
      "hong_tra_co",
      "tra_xanh_co",
      "hong_tra_khong",
      "tra_xanh_khong",
      "olong_khong",
    ] as const) {
      expect(doorFor(s, id)).toBe("cua_tu_tra_trai");
    }
    for (const id of ["xi_muoi", "vai_thieu", "olong_co", "bi_dao"] as const) {
      expect(doorFor(s, id)).toBe("cua_tu_tra_phai");
    }
    expect(doorFor(s, "nuoc_loc")).toBeUndefined();
    expect(doorFor(s, "sua_tuoi")).toBe("cua_tu_lanh");
  });

  it("bàn trân châu: mỗi nồi, mỗi khay một nắp riêng, Khó phải mở mới múc được", () => {
    const { s } = withCup(DIFFICULTY.kho);
    expect(doorFor(s, "banh_vuong")).toBe("nap_ban_banh_vuong");
    const scoop: GameAction = {
      type: "topping",
      item: "tc_duong_den",
      amount: { n: 1, unit: "va" },
      part: true,
    };
    expect(run(s, scoop).cups).toEqual(s.cups);
    const open = run(s, {
      type: "door",
      door: "nap_ban_tc_duong_den",
      open: true,
    });
    expect(run(open, scoop).cups).not.toEqual(open.cups);
  });

  it("tủ trà hai cánh chung ray: mở cánh này thì cánh kia tự khép (Khó)", () => {
    const { s: s0 } = withCup(DIFFICULTY.kho);
    let s = run(s0, { type: "door", door: "cua_tu_tra_trai", open: true });
    expect(s.openDoors.cua_tu_tra_trai).toBeDefined();
    s = run(s, { type: "door", door: "cua_tu_tra_phai", open: true });
    expect(s.openDoors.cua_tu_tra_phai).toBeDefined();
    expect(s.openDoors.cua_tu_tra_trai).toBeUndefined();
  });

  it("vị trí khay theo toppingLayout của Chi nhánh", () => {
    const layout = [
      "hat_e",
      "thach_dua",
      "thach_dua_dao",
      "thach_q",
      "thuy_tinh",
      "tc_3q",
      "aiyu",
      "dao_mieng",
      "suong_sao",
    ] as const;
    const { s: s0 } = withCup(
      { ...DIFFICULTY.kho, addonRate: 0, specialEvery: 1000 },
      { toppingLayout: [...layout] }
    );
    const s = run(
      s0,
      { type: "door", door: "nap_khay_0", open: true },
      GOOD[0]
    );
    expect(s.cups[0].done).toHaveLength(2);
  });

  it("peek: Vừa trừ peekPenalty (không tính lỗi); Dễ không trừ", () => {
    const { s: s0, order } = withCup();
    const s = run(s0, { type: "peek", orderId: order.id });
    expect(s.events).toContainEqual({
      type: "penalty",
      points: DIFFICULTY.vua.peekPenalty,
      reason: "peek",
      cupId: undefined,
    });
    expect(s.mistakes).toBe(0);
    const de = withCup({ ...DIFFICULTY.de, addonRate: 0, specialEvery: 1000 });
    expect(
      penalties(run(de.s, { type: "peek", orderId: de.order.id }))
    ).toEqual([]);
  });

  it("discard: bỏ ly, trừ nhẹ, lấy ly lại được", () => {
    const { s: s0, order, cupId } = withCup();
    let s = run(s0, GOOD[0], { type: "discard", cupId });
    expect(penalties(s)).toEqual(["discard"]);
    expect(s.cups).toEqual([]);
    expect(s.orders[0].cupId).toBeUndefined();
    s = run(s, {
      type: "takeCup",
      size: order.options.size,
      orderId: order.id,
    });
    expect(s.cups).toHaveLength(1);
    expect(s.cups[0].done).toHaveLength(1);
  });
});

describe("chặn thao tác không hợp lệ", () => {
  it("ly đã ép chỉ còn lắc", () => {
    const { s: s0 } = withCup();
    const s = run(s0, ...GOOD.slice(0, 7), GOOD[0]);
    expect(penalties(s)).toEqual([]);
    expect(s.events).toEqual([{ type: "sfx", name: "wrong" }]);
  });

  it("không có ly chọn thì không làm gì", () => {
    const s = run(createGame(setup()), { type: "tick", ms: 1000 }, GOOD[0]);
    expect(s.events).toEqual([{ type: "sfx", name: "wrong" }]);
    expect(s.score).toBe(0);
  });

  it("đủ maxCups thì không lấy thêm ly", () => {
    const { s: s0 } = withCup({ maxCustomers: 2, maxCups: 1 });
    let s = run(s0, { type: "tick", ms: 9000 });
    const o = s.orders.find((k) => !k.cupId)!;
    s = run(s, { type: "takeOrder", customerId: o.customerId });
    s = run(s, { type: "takeCup", size: o.options.size, orderId: o.id });
    expect(s.cups).toHaveLength(1);
    expect(s.events).toEqual([{ type: "sfx", name: "wrong" }]);
  });

  it("tạm dừng thì đồng hồ đứng", () => {
    const s = run(
      createGame(setup()),
      { type: "pause" },
      { type: "tick", ms: 5000 }
    );
    expect(s.now).toBe(0);
    expect(run(s, { type: "resume" }, { type: "tick", ms: 5000 }).now).toBe(
      5000
    );
  });
});

function directPour(item: IngredientId, amount: Amount) {
  return {
    type: "pour" as const,
    item,
    amount,
    into: "pitcher" as const,
    direct: true as const,
  };
}

describe("bỏ qua thao tác (missed_action)", () => {
  it("bỏ qua stir bằng bước kế chỉ phạt một missed_action, vẫn giao được", () => {
    const { s: s0, x, cupId } = withCup();
    let s = run(s0, ...GOOD.slice(0, 4), GOOD[5]);
    expect(penalties(s)).toEqual(["missed_action"]);
    expect(s.events).toContainEqual({
      type: "penalty",
      points: 10,
      reason: "missed_action",
      cupId,
    });
    expect(s.mistakes).toBe(1);
    expect(nextStep(s, cupId)).toMatchObject({ kind: "seal" });
    s = run(s, GOOD[6], GOOD[7], { type: "serve", cupId, customerId: x.id });
    expect(penalties(s)).toEqual([]);
    expect(s.served).toBe(1);
    expect(s.customers[0]).toMatchObject({ state: "served", mood: "happy" });
  });

  it("bỏ qua cả thao tác lẫn bước thường bị phạt cả hai lý do", () => {
    const { s: s0, cupId } = withCup();
    const s = run(s0, ...GOOD.slice(0, 4), GOOD[6]);
    expect(penalties(s)).toHaveLength(2);
    expect(penalties(s)).toEqual(
      expect.arrayContaining(["missed_action", "wrong_order"])
    );
    // stir đã chốt vào matched để không bị đòi lại; chỉ còn transfer mở.
    expect(nextStep(s, cupId)).toMatchObject({ kind: "transfer" });
  });

  it("nhảy cóc khi còn bước thường trước thao tác: thao tác chưa tới lượt nên không tính bỏ lỡ", () => {
    const { s: s0, cupId } = withCup();
    const s = run(s0, ...GOOD.slice(0, 3), GOOD[6]); // chưa rót trà vào ca đã ép
    expect(penalties(s)).toEqual(["wrong_order"]);
    expect(nextStep(s, cupId)).toMatchObject({ kind: "pour" });
  });

  it("giao ly còn shake chưa làm phạt một missed_action và vẫn tính giao đúng", () => {
    const { s: s0, x, cupId } = withCup();
    const s = run(s0, ...GOOD.slice(0, 7), {
      type: "serve",
      cupId,
      customerId: x.id,
    });
    expect(penalties(s)).toEqual(["missed_action"]);
    expect(s.served).toBe(1);
    expect(s.mistakes).toBe(1);
    expect(s.customers[0]).toMatchObject({ state: "served", mood: "happy" });
    const expected = POINTS.serve + 8 * POINTS.stepOk + POINTS.speedMax - 10;
    expect(s.score).toBe(expected);
  });

  it("bấm các thao tác đúng lúc không bị phạt", () => {
    const R_ACT: Recipe = {
      ...R,
      id: "t-act",
      steps: [
        { kind: "cup" },
        { kind: "add", item: "lat_chanh", amount: { n: 2, unit: "lat" } },
        { kind: "muddle" },
        { kind: "pour", item: "cot_chanh", amount: { n: 20, unit: "cc" } },
        { kind: "stir" },
        { kind: "seal" },
        { kind: "shake" },
      ],
    };
    const { s: s0, x, cupId } = withCup({}, { recipes: [R_ACT] });
    const s = run(
      s0,
      { type: "add", item: "lat_chanh", amount: { n: 2, unit: "lat" } },
      { type: "muddle" },
      {
        type: "pour",
        item: "cot_chanh",
        amount: { n: 20, unit: "cc" },
        into: "cup",
      },
      { type: "stir", into: "cup" },
      { type: "seal" },
      { type: "shake" },
      { type: "serve", cupId, customerId: x.id }
    );
    expect(penalties(s)).toEqual([]);
    expect(s.mistakes).toBe(0);
    expect(s.served).toBe(1);
  });
});

describe("rót trà thẳng từ ca đong (direct)", () => {
  const R_DIRECT: Recipe = {
    ...R,
    id: "t-direct",
    sizes: ["M"],
    sugars: [100],
    ices: ["binhthuong"],
    steps: [
      { kind: "cup" },
      {
        kind: "pour",
        item: "hong_tra_co",
        amount: { n: 200, unit: "ml" },
        into: "pitcher",
      },
      {
        kind: "pour",
        item: "tra_xanh_co",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      },
      { kind: "transfer" },
      { kind: "seal" },
    ],
  };

  it("hai lần rót thẳng tự hoàn thành transfer và cho điểm bằng lộ trình thường", () => {
    const a = withCup({}, { recipes: [R_DIRECT] });
    const s1 = run(
      a.s,
      directPour("hong_tra_co", { n: 200, unit: "ml" }),
      directPour("tra_xanh_co", { n: 150, unit: "ml" })
    );
    expect(penalties(s1)).toEqual([]);
    expect(s1.cups[0].pitcher).toEqual([]);
    expect(s1.cups[0].done[1]).toMatchObject({ kind: "pour", direct: true });
    expect(nextStep(s1, a.cupId)).toMatchObject({ kind: "seal" });
    const sDirect = run(
      s1,
      { type: "seal" },
      { type: "serve", cupId: a.cupId, customerId: a.x.id }
    );
    expect(penalties(sDirect)).toEqual([]);
    expect(sDirect.served).toBe(1);

    const b = withCup({}, { recipes: [R_DIRECT] });
    const sNormPre = run(
      b.s,
      {
        type: "pour",
        item: "hong_tra_co",
        amount: { n: 200, unit: "ml" },
        into: "pitcher",
      },
      {
        type: "pour",
        item: "tra_xanh_co",
        amount: { n: 150, unit: "ml" },
        into: "pitcher",
      }
    );
    expect("direct" in sNormPre.cups[0].done[1]).toBe(false);
    const sNormal = run(
      sNormPre,
      { type: "transfer" },
      { type: "seal" },
      { type: "serve", cupId: b.cupId, customerId: b.x.id }
    );
    expect(penalties(sNormal)).toEqual([]);
    expect(sDirect.score).toBe(sNormal.score);
  });

  it("rót thẳng khi ca trà chưa trống không tự hoàn thành transfer", () => {
    const { s: s0, cupId } = withCup({}, { recipes: [R_DIRECT] });
    const s = run(
      s0,
      {
        type: "pour",
        item: "hong_tra_co",
        amount: { n: 200, unit: "ml" },
        into: "pitcher",
      },
      directPour("tra_xanh_co", { n: 150, unit: "ml" })
    );
    expect(penalties(s)).toEqual([]);
    expect(s.cups[0].pitcher).toHaveLength(1);
    expect(nextStep(s, cupId)).toMatchObject({ kind: "transfer" });
  });

  it("chế độ Khó đóng hết cửa: đồ đã lấy sẵn (trà trong ca, sốt trong cúp) rót được, không cần mở lại cửa", () => {
    const R_DOOR: Recipe = {
      ...R_DIRECT,
      steps: [
        { kind: "cup" },
        {
          kind: "pour",
          item: "hong_tra_co",
          amount: { n: 200, unit: "ml" },
          into: "pitcher",
        },
        { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
        { kind: "seal" },
      ],
    };
    const { s: s0 } = withCup(
      { ...DIFFICULTY.kho, addonRate: 0, specialEvery: 1000 },
      { recipes: [R_DOOR] }
    );
    const sTea = run(s0, directPour("hong_tra_co", { n: 200, unit: "ml" }));
    expect(sTea.cups[0].done).toHaveLength(2);
    expect(penalties(sTea)).toEqual([]);

    const sSauce = run(sTea, {
      type: "pour",
      item: "kem_beo",
      amount: { n: 30, unit: "cc" },
      into: "cup",
    });
    expect(sSauce.cups[0].done).toHaveLength(3);
    expect(sSauce.events).not.toContainEqual({ type: "sfx", name: "door" });
  });
});

describe("trà đã múc xong thì không cần mở cửa tủ lại (Khó)", () => {
  it.each(["cup", "pitcher"] as const)("rót vào %s", (into) => {
    const recipe: Recipe = {
      ...R,
      id: "t-door",
      steps: [
        { kind: "cup" },
        {
          kind: "pour",
          item: "olong_co",
          amount: { n: 300, unit: "ml" },
          into,
        },
        { kind: "seal" },
      ],
    };
    const { s: s0 } = withCup({ manualDoors: true }, { recipes: [recipe] });
    const s = run(s0, {
      type: "pour",
      item: "olong_co",
      amount: { n: 300, unit: "ml" },
      into,
    });
    expect(s.cups[0].done.at(-1)).toMatchObject({ item: "olong_co", into });
    expect(penalties(s)).toEqual([]);
  });
});

describe("hết ca", () => {
  it("hết shiftMs → over + shiftOver; sau đó bỏ qua mọi action", () => {
    let s = run(createGame(setup()), { type: "tick", ms: 1000 });
    s = run(s, { type: "tick", ms: DIFFICULTY.vua.shiftMs });
    expect(s.over).toBe(true);
    expect(s.now).toBe(DIFFICULTY.vua.shiftMs);
    expect(s.events).toContainEqual({ type: "shiftOver" });
    const after = run(s, {
      type: "takeOrder",
      customerId: s.customers[0]?.id ?? "x",
    });
    expect(after.events).toEqual([]);
    expect(shiftResult(s)).toMatchObject({ difficulty: "vua", stars: 0 });
  });
});

describe("đơn", () => {
  const R2: Recipe = {
    ...R,
    id: "t-b",
    sizes: ["M"],
    sugars: [100],
    addons: true,
  };
  const R3: Recipe = { ...R, id: "t-c", ices: ["khong"] };
  const doses: ToppingDose[] = [
    { item: "hat_e", amount: { n: 1, unit: "va" } },
    { item: "thach_q", amount: { n: 1, unit: "va" } },
    { item: "aiyu", amount: { n: 1, unit: "va" } },
  ];

  it("mọi món ra một lượt rồi mới lặp; lựa chọn trong những gì món có", () => {
    let s = createGame(
      setup(
        { maxCustomers: 5, patienceMs: 1e9, shiftMs: 1e9, addonRate: 1 },
        { recipes: [R, R2, R3], toppingDoses: doses }
      )
    );
    for (let i = 0; i < 6; i++) s = run(s, { type: "tick", ms: 9000 });
    const ids = s.orders.map((o) => o.recipeId);
    expect(ids).toHaveLength(5);
    expect(new Set(ids.slice(0, 3)).size).toBe(3);
    expect(ids[3]).not.toBe(ids[4]);
    for (const o of s.orders) {
      const r = [R, R2, R3].find((k) => k.id === o.recipeId)!;
      expect(r.sizes).toContain(o.options.size);
      expect(r.sugars).toContain(o.options.sugar);
      expect(r.ices).toContain(o.options.ice);
      expect(o.options.addons).toHaveLength(r.addons ? 2 : 0);
    }
  });

  it("topping gọi thêm: 0–2 cái khác nhau theo addonRate", () => {
    const r = { ...R, addons: true };
    const two = makeOptions(makeRng(3), r, doses, 1, true).addons;
    expect(two).toHaveLength(2);
    expect(new Set(two).size).toBe(2);
    expect(makeOptions(makeRng(3), r, doses, 0, true).addons).toEqual([]);
  });

  it("Dễ/Vừa không ra đơn phải để hộp riêng, nhưng giữ nguyên bước đổi theo mức đá", () => {
    const r = FIXTURE_RECIPES.find((x) => x.id === "fx-kem-may")!;
    const ices = (specials: boolean) =>
      new Set(
        Array.from(
          { length: 40 },
          (_, i) => makeOptions(makeRng(i + 1), r, [], 0, specials).ice
        )
      );
    expect([...ices(false)]).toEqual(["binhthuong"]);
    expect([...ices(true)].sort()).toEqual(["binhthuong", "khong"]);

    // Trà nằm ở bước có điều kiện theo mức đá: mọi độ khó, mọi mức đá đều phải có trà.
    const tea = FIXTURE_RECIPES.find((x) => x.id === "fx-chanh-gio")!;
    for (const level of ["de", "vua", "kho"] as const)
      for (let seed = 1; seed <= 20; seed++) {
        let g = createGame({
          ...setup(),
          config: DIFFICULTY[level],
          recipes: [tea],
          seed,
        });
        while (!g.orders.length) g = reduce(g, { type: "tick", ms: 500 });
        expect(g.orders[0].steps.map((st) => st.item)).toContain(
          "tra_xanh_khong"
        );
      }
  });
});

/** Thao tác đúng cho một bước (bot chơi theo nextStep). */
function actionFor(st: ResolvedStep): GameAction {
  switch (st.kind) {
    case "topping":
      return { type: "topping", item: st.item!, amount: st.amount! };
    case "pour":
      return {
        type: "pour",
        item: st.item!,
        amount: st.amount!,
        into: st.into ?? "cup",
      };
    case "ice":
      return { type: "ice", amount: st.amount! };
    case "stir":
      return { type: "stir", into: st.into ?? "cup" };
    case "add":
      return {
        type: "add",
        item: st.item!,
        amount: st.amount ?? { n: 1, unit: "mieng" },
      };
    case "lid":
      return { type: "lid", lid: st.lid! };
    case "muddle":
    case "transfer":
    case "seal":
    case "shake":
      return { type: st.kind };
    case "cup":
      throw new Error("bước cup làm bằng takeCup");
  }
}

const DOORS = [
  "cua_tu_da",
  "cua_ngan_sot",
  "cua_tu_lanh",
  "cua_tu_dong",
  "cua_tu_tra_trai",
  "cua_tu_tra_phai",
  ...Array.from({ length: 9 }, (_, i) => `nap_khay_${i}` as const),
  "nap_ban_tc_duong_den",
] as const;

describe.each(["de", "vua", "kho"] as const)(
  "bot chơi trọn ca với món mẫu (%s)",
  (d) => {
    it("mọi đơn làm được theo nextStep, 0 lỗi", () => {
      let s = createGame({
        config: DIFFICULTY[d],
        recipes: FIXTURE_RECIPES,
        toppingDoses: FIXTURE_DOSES,
        characterIds: { regular: ["meo1", "cho1", "meo2"], special: ["sao1"] },
        seed: 2026,
      });
      let sawAddon = false;
      while (!s.over) {
        s = run(s, { type: "tick", ms: 9000 });
        for (const x of s.customers.filter((k) => k.state === "ordering")) {
          const o = s.orders.find((k) => k.id === x.orderId)!;
          sawAddon ||= o.steps.some((st) => st.addon);
          const open = s.config.manualDoors
            ? DOORS.map((door): GameAction => ({
                type: "door",
                door,
                open: true,
              }))
            : [];
          s = run(
            s,
            ...open,
            { type: "takeOrder", customerId: x.id },
            { type: "takeCup", size: o.options.size, orderId: o.id }
          );
          const cupId = s.selectedCupId!;
          for (let st = nextStep(s, cupId); st; st = nextStep(s, cupId)) {
            // Tủ trà hai cánh chung ray: mở đúng cánh của món ngay trước khi lấy.
            const door = st.item && doorFor(s, st.item);
            if (s.config.manualDoors && door)
              s = run(s, { type: "door", door, open: true });
            s = run(s, actionFor(st));
            expect(penalties(s), `${o.recipeId} ${st.kind}`).toEqual([]);
          }
          s = run(
            s,
            { type: "serve", cupId, customerId: x.id },
            ...open.map((a) => ({ ...a, open: false }) as GameAction)
          );
          expect(penalties(s), o.recipeId).toEqual([]);
        }
      }
      expect(s.mistakes).toBe(0);
      expect(s.served).toBeGreaterThan(5);
      if (d !== "de") expect(sawAddon).toBe(true);
      expect(shiftResult(s).stars).toBeGreaterThan(0);
    });
  }
);

describe("lượng góp dần (part)", () => {
  it("2 lần part 1 vá rồi bước kế → chấm một lần đủ 2 vá, không phạt", () => {
    const { s: s0 } = withCup();
    const q0 = s0.cups[0].quality!;
    const scoop1 = {
      type: "topping" as const,
      item: "hat_e" as const,
      amount: { n: 1, unit: "va" as const },
      part: true as const,
    };
    const s1 = run(s0, scoop1);
    expect(s1.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
    expect(s1.cups[0].done).toHaveLength(1);
    expect(s1.cups[0].matched).toEqual([0]);
    expect(s1.cups[0].quality).toBe(q0);
    expect(s1.events).toEqual([{ type: "sfx", name: "scoop" }]);
    expect(penalties(s1)).toEqual([]);

    const s2 = run(s1, scoop1);
    expect(s2.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 2, unit: "va" },
    });
    expect(s2.cups[0].done).toHaveLength(1);
    expect(s2.events).toEqual([{ type: "sfx", name: "scoop" }]);
    expect(penalties(s2)).toEqual([]);

    const s3 = run(s2, GOOD[1]);
    expect(s3.cups[0].part).toBeUndefined();
    expect(s3.cups[0].done.map((p) => p.kind)).toEqual([
      "cup",
      "topping",
      "pour",
    ]);
    expect(s3.cups[0].done[1].amount).toEqual({ n: 2, unit: "va" });
    expect(s3.cups[0].quality).toBe(q0 + 2 * POINTS.stepOk);
    expect(penalties(s3)).toEqual([]);
    expect(s3.events).toEqual([
      { type: "sfx", name: "scoop" },
      { type: "sfx", name: "pour" },
    ]);
  });

  it("cộng 1 + 0,5 vá và add góp dần nhiều lần", () => {
    const R_HALF: Recipe = {
      ...R,
      id: "t-half",
      steps: [
        { kind: "cup" },
        { kind: "topping", item: "hat_e", amount: { n: 1.5, unit: "va" } },
        { kind: "add", item: "lat_chanh", amount: { n: 2, unit: "lat" } },
        { kind: "seal" },
      ],
    };
    const { s: s0 } = withCup({}, { recipes: [R_HALF] });
    const q0 = s0.cups[0].quality!;
    const s1 = run(
      s0,
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        part: true,
      },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 0.5, unit: "va" },
        part: true,
      }
    );
    expect(s1.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1.5, unit: "va" },
    });

    // Đổi sang add part → chốt hat_e rồi bắt đầu part lat_chanh
    const s2 = run(
      s1,
      {
        type: "add",
        item: "lat_chanh",
        amount: { n: 1, unit: "lat" },
        part: true,
      },
      {
        type: "add",
        item: "lat_chanh",
        amount: { n: 1, unit: "lat" },
        part: true,
      }
    );
    expect(s2.events).toEqual([{ type: "sfx", name: "tap" }]);
    expect(s2.cups[0].part).toMatchObject({
      kind: "add",
      item: "lat_chanh",
      amount: { n: 2, unit: "lat" },
    });

    const s3 = run(s2, { type: "seal" });
    expect(penalties(s3)).toEqual([]);
    expect(s3.cups[0].part).toBeUndefined();
    expect(s3.cups[0].quality).toBe(q0 + 3 * POINTS.stepOk);
  });

  it("thiếu vá → phạt amount_off đúng lúc sang bước kế, không phải lúc múc", () => {
    const { s: s0 } = withCup();
    const s1 = run(s0, {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(penalties(s1)).toEqual([]);
    expect(s1.mistakes).toBe(0);
    expect(s1.score).toBe(0);

    const s2 = run(s1, GOOD[1]);
    expect(penalties(s2)).toEqual(["amount_off"]);
    expect(s2.mistakes).toBe(1);
    expect(s2.cups[0].part).toBeUndefined();
    expect(s2.cups[0].done[1]).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
    // Event của việc chốt đứng trước event của bước kế
    const penaltyIdx = s2.events.findIndex(
      (e) => e.type === "penalty" && e.reason === "amount_off"
    );
    const pourIdx = s2.events.findIndex(
      (e) => e.type === "sfx" && e.name === "pour"
    );
    expect(penaltyIdx).toBeGreaterThanOrEqual(0);
    expect(pourIdx).toBeGreaterThan(penaltyIdx);
  });

  it("đổi topping khác thì chốt cái trước", () => {
    const R_TWO_TOP: Recipe = {
      ...R,
      id: "t-2top",
      steps: [
        { kind: "cup" },
        { kind: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
        { kind: "topping", item: "thach_q", amount: { n: 1, unit: "va" } },
        { kind: "seal" },
      ],
    };
    const { s: s0 } = withCup({}, { recipes: [R_TWO_TOP] });
    const s1 = run(s0, {
      type: "topping",
      item: "hat_e",
      amount: { n: 2, unit: "va" },
      part: true,
    });
    const s2 = run(s1, {
      type: "topping",
      item: "thach_q",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(penalties(s2)).toEqual([]);
    expect(s2.cups[0].done.map((p) => p.item)).toEqual([undefined, "hat_e"]);
    expect(s2.cups[0].part).toMatchObject({
      kind: "topping",
      item: "thach_q",
      amount: { n: 1, unit: "va" },
    });
    expect(s2.events).toEqual([
      { type: "sfx", name: "scoop" },
      { type: "sfx", name: "scoop" },
    ]);
  });

  it("giao ly, chọn ly khác, seal và takeCup đều chốt part", () => {
    // 1) serve chốt part
    const R_LID: Recipe = {
      ...R,
      id: "t-lid",
      steps: [
        { kind: "cup" },
        { kind: "lid", lid: "bang" },
        { kind: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
      ],
    };
    const a = withCup({}, { recipes: [R_LID] });
    const aServed = run(
      a.s,
      { type: "lid", lid: "bang" },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 2, unit: "va" },
        part: true,
      },
      { type: "serve", cupId: a.cupId, customerId: a.x.id }
    );
    expect(penalties(aServed)).toEqual([]);
    expect(aServed.served).toBe(1);
    const scoopA = aServed.events.findIndex(
      (e) => e.type === "sfx" && e.name === "scoop"
    );
    const serveA = aServed.events.findIndex(
      (e) => e.type === "sfx" && e.name === "serve"
    );
    expect(scoopA).toBeGreaterThanOrEqual(0);
    expect(serveA).toBeGreaterThan(scoopA);

    // 2) seal chốt part
    const R_SEAL: Recipe = {
      ...R,
      id: "t-seal",
      steps: [
        { kind: "cup" },
        { kind: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
        { kind: "seal" },
      ],
    };
    const b = withCup({}, { recipes: [R_SEAL] });
    const bSealed = run(
      b.s,
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 2, unit: "va" },
        part: true,
      },
      { type: "seal" }
    );
    expect(penalties(bSealed)).toEqual([]);
    expect(bSealed.cups[0].part).toBeUndefined();
    expect(bSealed.cups[0].sealed).toBe(true);
    expect(bSealed.cups[0].done.map((p) => p.kind)).toEqual([
      "cup",
      "topping",
      "seal",
    ]);
    expect(bSealed.events).toEqual([
      { type: "sfx", name: "scoop" },
      { type: "sfx", name: "seal" },
    ]);

    // 3) takeCup và selectCup sang ly khác đều chốt part của ly đang chọn
    const c = withCup({ maxCustomers: 2, maxCups: 2 });
    let sc = run(c.s, { type: "tick", ms: 9000 });
    const x2 = sc.customers.find((k) => k.state === "ordering")!;
    const o2 = sc.orders.find((k) => k.customerId === x2.id)!;
    sc = run(
      sc,
      { type: "takeOrder", customerId: x2.id },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 2, unit: "va" },
        part: true,
      },
      { type: "takeCup", size: o2.options.size, orderId: o2.id }
    );
    const cup1 = sc.cups.find((k) => k.id === c.cupId)!;
    const cup2Id = sc.selectedCupId!;
    expect(cup2Id).not.toBe(c.cupId);
    expect(cup1.part).toBeUndefined();
    expect(cup1.done.map((p) => p.kind)).toEqual(["cup", "topping"]);
    expect(sc.events).toEqual([
      { type: "sfx", name: "scoop" },
      { type: "sfx", name: "stick" },
    ]);

    // selectCup sang cup1 không chốt (cup2 chưa có part), thêm part lên cup2 rồi selectCup sang cup1
    sc = run(
      sc,
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 2, unit: "va" },
        part: true,
      },
      { type: "selectCup", cupId: c.cupId }
    );
    const cup2 = sc.cups.find((k) => k.id === cup2Id)!;
    expect(sc.selectedCupId).toBe(c.cupId);
    expect(cup2.part).toBeUndefined();
    expect(cup2.done.map((p) => p.kind)).toEqual(["cup", "topping"]);
    expect(sc.events).toEqual([{ type: "sfx", name: "scoop" }]);
  });

  it("takeCup sai cỡ, hết chỗ và giao nhầm khách không chốt part, múc tiếp vẫn đúng", () => {
    const scoop1: GameAction = {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    };
    const { s: s0, cupId } = withCup({ maxCustomers: 2, maxCups: 2 });
    let s = run(s0, { type: "tick", ms: 9000 });
    const x2 = s.customers.find((k) => k.state === "ordering")!;
    const o2 = s.orders.find((k) => k.customerId === x2.id)!;
    const wrongSize = o2.options.size === "M" ? "L" : "M";
    s = run(s, { type: "takeOrder", customerId: x2.id }, scoop1);
    const full: GameState = { ...s, config: { ...s.config, maxCups: 1 } };

    for (const [from, bad, reasons] of [
      [s, { type: "takeCup", size: wrongSize, orderId: o2.id }, ["wrong_size"]],
      [full, { type: "takeCup", size: o2.options.size, orderId: o2.id }, []],
      [s, { type: "serve", cupId, customerId: x2.id }, ["wrong_customer"]],
    ] as [GameState, GameAction, PenaltyReason[]][]) {
      const after = run(from, bad);
      expect(penalties(after)).toEqual(reasons);
      expect(after.cups[0].part?.amount).toEqual({ n: 1, unit: "va" });
      const more = run(after, scoop1);
      expect(penalties(more)).toEqual([]);
      expect(more.cups[0].part?.amount).toEqual({ n: 2, unit: "va" });
    }
  });

  it("tick, door và selectCup chính ly đó không chốt part", () => {
    const {
      s: s0,
      cupId,
      order,
    } = withCup({
      ...DIFFICULTY.kho,
      addonRate: 0,
      specialEvery: 1000,
    });
    let s = run(
      s0,
      { type: "door", door: "nap_khay_7", open: true },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        part: true,
      }
    );
    expect(s.cups[0].part).toBeDefined();

    s = run(
      s,
      { type: "tick", ms: 500 },
      { type: "door", door: "nap_khay_7", open: false },
      { type: "selectCup", cupId },
      { type: "peek", orderId: order.id },
      { type: "pause" },
      { type: "resume" }
    );
    expect(s.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
    expect(s.cups[0].done).toHaveLength(1);
    expect(s.mistakes).toBe(0); // xem thẻ trừ điểm nhưng không tính lỗi
  });

  it("Khó: khép nắp sau khi múc rồi làm bước khác không bị chặn cửa", () => {
    const { s: s0 } = withCup({
      ...DIFFICULTY.kho,
      addonRate: 0,
      specialEvery: 1000,
    });
    const s1 = run(
      s0,
      { type: "door", door: "nap_khay_7", open: true },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 2, unit: "va" },
        part: true,
      }
    );
    expect(s1.cups[0].part).toBeDefined();

    const s2 = run(s1, { type: "door", door: "nap_khay_7", open: false });
    expect(s2.cups[0].part).toBeDefined();

    const s3 = run(
      s2,
      { type: "door", door: "cua_ngan_sot", open: true },
      GOOD[1]
    );
    expect(penalties(s3)).toEqual([]);
    expect(s3.cups[0].part).toBeUndefined();
    expect(s3.cups[0].done.map((p) => p.kind)).toEqual([
      "cup",
      "topping",
      "pour",
    ]);
  });

  it("nắp đóng hoặc ly đã ép bị chặn khi gửi part, không đổi ly và không chốt part cũ", () => {
    const { s: s0 } = withCup({
      ...DIFFICULTY.kho,
      addonRate: 0,
      specialEvery: 1000,
    });
    const blockedNoPart = run(s0, {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(blockedNoPart.events).toEqual([
      { type: "sfx", name: "door" },
      { type: "vibrate" },
    ]);
    expect(blockedNoPart.cups[0].part).toBeUndefined();
    expect(blockedNoPart.cups[0].done).toHaveLength(1);

    const withPart = run(
      s0,
      { type: "door", door: "nap_khay_7", open: true },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        part: true,
      }
    );
    expect(withPart.cups[0].part).toBeDefined();

    // Cửa thùng đá đóng → ice part bị chặn, giữ nguyên part hat_e
    const blockedWithPart = run(withPart, {
      type: "ice",
      amount: { mark: 200 },
      part: true,
    });
    expect(blockedWithPart.events).toEqual([
      { type: "sfx", name: "door" },
      { type: "vibrate" },
    ]);
    expect(blockedWithPart.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
    expect(blockedWithPart.cups[0].done).toHaveLength(1);
    expect(penalties(blockedWithPart)).toEqual([]);

    // Ly đã ép → sfx wrong
    const de = withCup();
    const sealed = run(de.s, ...GOOD.slice(0, 7), {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(sealed.events).toEqual([{ type: "sfx", name: "wrong" }]);
    expect(sealed.cups[0].part).toBeUndefined();
  });

  it("sai nguyên liệu phạt ngay và không để lại part", () => {
    const { s: s0 } = withCup();
    const wrongDirect = run(s0, {
      type: "topping",
      item: "thach_q",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(penalties(wrongDirect)).toEqual(["wrong_item"]);
    expect(wrongDirect.cups[0].part).toBeUndefined();
    expect(wrongDirect.cups[0].done.at(-1)).toMatchObject({ item: "thach_q" });

    // Đang có part đúng rồi chọn sai nguyên liệu → chốt part cũ trước, sai phạt ngay, không giữ part
    const withOld = run(s0, {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    const wrongAfter = run(withOld, {
      type: "topping",
      item: "thach_q",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(penalties(wrongAfter)).toEqual(["amount_off", "wrong_item"]);
    expect(wrongAfter.cups[0].part).toBeUndefined();
    expect(wrongAfter.cups[0].done.map((p) => p.item)).toEqual([
      undefined,
      "hat_e",
      "thach_q",
    ]);
  });

  it("đá góp mark 200 rồi 400 → chấm 400; full thay thế mark", () => {
    const R_ICE: Recipe = {
      ...R,
      id: "t-ice",
      steps: [
        { kind: "cup" },
        { kind: "ice", amount: { mark: 400 } },
        { kind: "seal" },
      ],
    };
    const { s: s0 } = withCup({}, { recipes: [R_ICE] });
    const q0 = s0.cups[0].quality!;
    const s1 = run(s0, { type: "ice", amount: { mark: 200 }, part: true });
    expect(s1.cups[0].part).toMatchObject({
      kind: "ice",
      item: "da",
      amount: { mark: 200 },
    });
    expect(s1.events).toEqual([{ type: "sfx", name: "ice" }]);
    expect(penalties(s1)).toEqual([]);

    const s2 = run(s1, { type: "ice", amount: { mark: 400 }, part: true });
    expect(s2.cups[0].part).toMatchObject({
      kind: "ice",
      item: "da",
      amount: { mark: 400 },
    });
    expect(s2.events).toEqual([{ type: "sfx", name: "ice" }]);
    expect(penalties(s2)).toEqual([]);

    const s3 = run(s2, { type: "seal" });
    expect(penalties(s3)).toEqual([]);
    expect(s3.cups[0].part).toBeUndefined();
    expect(s3.cups[0].done[1].amount).toEqual({ mark: 400 });
    expect(s3.cups[0].quality).toBe(q0 + 2 * POINTS.stepOk);

    // full thay thế mark
    const R_ICE_FULL: Recipe = {
      ...R_ICE,
      id: "t-ice-full",
      steps: [
        { kind: "cup" },
        { kind: "ice", amount: { full: true } },
        { kind: "seal" },
      ],
    };
    const f0 = withCup({}, { recipes: [R_ICE_FULL] }).s;
    const f1 = run(
      f0,
      { type: "ice", amount: { mark: 300 }, part: true },
      { type: "ice", amount: { full: true }, part: true }
    );
    expect(f1.cups[0].part?.amount).toEqual({ full: true });
  });

  it("discard ly có part chỉ trừ discard; bỏ ly khác giữ nguyên part ly đang chọn", () => {
    const { s: s0, cupId } = withCup();
    const s1 = run(s0, {
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    const s2 = run(s1, { type: "discard", cupId });
    expect(penalties(s2)).toEqual(["discard"]);
    expect(s2.mistakes).toBe(1);
    expect(s2.score).toBe(-POINTS.penalty.discard);
    expect(s2.cups).toEqual([]);

    // 2 ly: bỏ ly 2 không đụng part của ly 1 đang chọn
    const c = withCup({ maxCustomers: 2, maxCups: 2 });
    let sc = run(c.s, { type: "tick", ms: 9000 });
    const x2 = sc.customers.find((k) => k.state === "ordering")!;
    const o2 = sc.orders.find((k) => k.customerId === x2.id)!;
    sc = run(
      sc,
      { type: "takeOrder", customerId: x2.id },
      { type: "takeCup", size: o2.options.size, orderId: o2.id }
    );
    const cup2Id = sc.selectedCupId!;
    sc = run(
      sc,
      { type: "selectCup", cupId: c.cupId },
      {
        type: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        part: true,
      },
      { type: "discard", cupId: cup2Id }
    );
    expect(penalties(sc)).toEqual(["discard"]);
    expect(sc.selectedCupId).toBe(c.cupId);
    expect(sc.cups).toHaveLength(1);
    expect(sc.cups[0].part).toMatchObject({
      kind: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
    });
  });

  it("settle trả chính state nếu không có part, và chốt mà không sửa state gốc khi có part", () => {
    const { s: s0 } = withCup();
    expect(settle(s0)).toBe(s0);

    const s1 = deepFreeze(
      run(s0, {
        type: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        part: true,
      })
    );
    const settled = settle(s1);
    expect(settled).not.toBe(s1);
    expect(settled.events).toEqual([]);
    expect(settled.cups[0].part).toBeUndefined();
    expect(settled.cups[0].done.map((p) => p.kind)).toEqual(["cup", "topping"]);
    expect(settled.mistakes).toBe(1);
    expect(settled.score).toBe(-POINTS.penalty.amount_off);
    expect(s1.cups[0].part).toBeDefined();
    expect(s1.mistakes).toBe(0);
  });
});
