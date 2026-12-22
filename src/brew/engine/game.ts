// Lõi game: reducer thuần, xác định theo seed (RNG lưu trong state.seed). Luật: spec §5.
import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  type IngredientId,
  type StationId,
} from "../../recipes/ingredients";
import type { Amount, ResolvedStep } from "../../recipes/types";
import { FIRST_ARRIVAL_MS, POINTS } from "./config";
import { emit, newId, penalize, removeCup, type Ctx } from "./ctx";
import { tickCustomers } from "./customers";
import { makeRng, shuffle } from "./rng";
import { compareAmount, isActionStep, starsFor, stepMatches } from "./scoring";
import type {
  DoorId,
  GameAction,
  GameSetup,
  GameState,
  PerformedStep,
  SfxName,
  ShiftResult,
  StationDoor,
} from "./types";

export function createGame(setup: GameSetup): GameState {
  const rng = makeRng(setup.seed);
  const deck = shuffle(
    rng,
    setup.recipes.map((r) => r.id)
  );
  return {
    config: setup.config,
    seed: rng.seed,
    now: 0,
    paused: false,
    over: false,
    score: 0,
    served: 0,
    mistakes: 0,
    customers: [],
    orders: [],
    cups: [],
    openDoors: {},
    deck,
    events: [],
    recipes: setup.recipes,
    toppingDoses: setup.toppingDoses,
    characterIds: setup.characterIds,
    toppingLayout: setup.toppingLayout ?? DEFAULT_TOPPING_LAYOUT,
    nextId: 1,
    nextArrivalAt: FIRST_ARRIVAL_MS,
  };
}

export function reduce(state: GameState, action: GameAction): GameState {
  const c: Ctx = {
    s: {
      ...state,
      customers: [...state.customers],
      orders: [...state.orders],
      cups: [...state.cups],
      openDoors: { ...state.openDoors },
      events: [],
    },
    rng: makeRng(state.seed),
  };
  if (state.over) return c.s;
  if (state.paused && action.type !== "resume") return c.s;
  apply(c, action);
  c.s.seed = c.rng.seed;
  return c.s;
}

function apply(c: Ctx, a: GameAction) {
  const s = c.s;
  switch (a.type) {
    case "tick": {
      s.now = Math.min(s.now + Math.max(0, a.ms), s.config.shiftMs);
      tickCustomers(c);
      tickDoors(c);
      if (s.now >= s.config.shiftMs) {
        s.over = true;
        emit(c, { type: "sfx", name: "timeUp" }, { type: "shiftOver" });
      }
      return;
    }
    case "pause":
      s.paused = true;
      return;
    case "resume":
      s.paused = false;
      return;
    case "takeOrder": {
      const i = s.customers.findIndex(
        (x) => x.id === a.customerId && x.state === "ordering"
      );
      if (i < 0) return;
      const x = s.customers[i];
      s.customers[i] = { ...x, state: "waiting" };
      s.orders = s.orders.map((o) =>
        o.id === x.orderId ? { ...o, labelPrinted: true } : o
      );
      emit(
        c,
        { type: "sfx", name: "print" },
        { type: "say", customerId: x.id, situation: "order" }
      );
      return;
    }
    case "takeCup": {
      const oi = s.orders.findIndex((o) => o.id === a.orderId);
      const o = s.orders[oi];
      if (!o || !o.labelPrinted || o.cupId) return;
      if (s.cups.length >= s.config.maxCups)
        return emit(c, { type: "sfx", name: "wrong" });
      if (a.size !== o.options.size) return penalize(c, "wrong_size");
      settleSelected(c);
      const id = newId(c, "k");
      const hasCupStep = o.steps[0]?.kind === "cup";
      s.cups.push({
        id,
        size: a.size,
        orderId: o.id,
        done: [{ kind: "cup", at: s.now }],
        pitcher: [],
        sealed: false,
        matched: hasCupStep ? [0] : [],
        quality: hasCupStep ? POINTS.stepOk : 0,
      });
      s.orders[oi] = { ...o, cupId: id };
      s.selectedCupId = id;
      emit(c, { type: "sfx", name: "stick" });
      return;
    }
    case "selectCup":
      if (!s.cups.some((k) => k.id === a.cupId)) return;
      if (a.cupId !== s.selectedCupId) settleSelected(c);
      s.selectedCupId = a.cupId;
      return;
    case "serve":
      return serve(c, a.cupId, a.customerId);
    case "discard": {
      const cup = s.cups.find((k) => k.id === a.cupId);
      if (!cup) return;
      removeCup(c, cup.id);
      s.orders = s.orders.map((o) =>
        o.id === cup.orderId ? { ...o, cupId: undefined } : o
      );
      penalize(c, "discard", cup.id);
      emit(c, { type: "sfx", name: "trash" });
      return;
    }
    case "door": {
      if (!s.config.manualDoors) return;
      if (a.open) {
        s.openDoors[a.door] ??= s.now;
        const other = TEA_DOOR_PAIR[a.door as TeaDoor];
        if (other) delete s.openDoors[other]; // hai cánh kéo chung ray
      } else delete s.openDoors[a.door];
      emit(c, { type: "sfx", name: "door" });
      return;
    }
    case "peek":
      if (s.config.hint === "peek" && s.orders.some((o) => o.id === a.orderId))
        penalize(c, "peek");
      return;
    default:
      if (
        (a.type === "topping" || a.type === "add" || a.type === "ice") &&
        a.part
      )
        return doPartStep(c, a);
      settleSelected(c);
      return doStep(c, performed(a, s.now));
  }
}

type StepAction = Extract<
  GameAction,
  {
    type:
      | "topping"
      | "pour"
      | "ice"
      | "muddle"
      | "stir"
      | "transfer"
      | "add"
      | "lid"
      | "seal"
      | "shake";
  }
>;

function performed(a: StepAction, at: number): PerformedStep {
  switch (a.type) {
    case "topping":
    case "add":
      return { kind: a.type, item: a.item, amount: a.amount, at };
    case "pour":
      return a.direct
        ? {
            kind: "pour",
            item: a.item,
            amount: a.amount,
            into: a.into,
            direct: true,
            at,
          }
        : { kind: "pour", item: a.item, amount: a.amount, into: a.into, at };
    case "ice":
      return { kind: "ice", item: "da", amount: a.amount, at };
    case "stir":
      return { kind: "stir", into: a.into, at };
    case "lid":
      return { kind: "lid", lid: a.lid, at };
    default:
      return { kind: a.type, at };
  }
}

const STEP_SFX: Record<PerformedStep["kind"], SfxName> = {
  cup: "stick",
  topping: "scoop",
  pour: "pour",
  ice: "ice",
  muddle: "muddle",
  stir: "stir",
  transfer: "pour",
  add: "tap",
  lid: "stick",
  seal: "seal",
  shake: "shake",
};

const STATION_DOOR: StationDoor = {
  tu_lanh: "cua_tu_lanh",
  tu_dong: "cua_tu_dong",
  ngan_sot: "cua_ngan_sot",
  thung_da: "cua_tu_da",
};

/** Tủ trà: thùng nửa nào lấy qua cánh kéo nửa đó (theo quán thật); nước lọc để ngoài tủ. */
export const TEA_DOORS: Partial<Record<IngredientId, DoorId>> = {
  hong_tra_co: "cua_tu_tra_trai",
  tra_xanh_co: "cua_tu_tra_trai",
  hong_tra_khong: "cua_tu_tra_trai",
  tra_xanh_khong: "cua_tu_tra_trai",
  olong_khong: "cua_tu_tra_trai",
  xi_muoi: "cua_tu_tra_phai",
  vai_thieu: "cua_tu_tra_phai",
  olong_co: "cua_tu_tra_phai",
  bi_dao: "cua_tu_tra_phai",
};

export type TeaDoor = "cua_tu_tra_trai" | "cua_tu_tra_phai";
/** Hai cánh kính tủ trà chung ray: mở cánh này là cánh kia khép lại. */
export const TEA_DOOR_PAIR: Record<TeaDoor, TeaDoor> = {
  cua_tu_tra_trai: "cua_tu_tra_phai",
  cua_tu_tra_phai: "cua_tu_tra_trai",
};

/** Cửa phải mở để lấy nguyên liệu này (khay topping: nắp của ô đang chứa nó). */
export function doorFor(s: GameState, item: IngredientId): DoorId | undefined {
  const station: StationId = INGREDIENTS[item].station;
  if (station === "tu_tra") return TEA_DOORS[item];
  if (station !== "khay_topping") return STATION_DOOR[station];
  // Nước đào lấy từ khay đào miếng.
  const tray = item === "nuoc_dao" ? "dao_mieng" : item;
  const slot = (s.toppingLayout ?? DEFAULT_TOPPING_LAYOUT).indexOf(tray);
  return slot < 0 ? undefined : `nap_khay_${slot}`;
}

function sameAmountUnit(a: Amount | undefined, b: Amount | undefined): boolean {
  if (!a || !b) return false;
  if ("n" in a) return "n" in b && a.unit === b.unit;
  return !("n" in b);
}

/** Chốt phần đang góp của ly đang chọn thành bước thật; bỏ qua kiểm cửa vì nắp có thể đã khép sau khi múc. */
function settleSelected(c: Ctx) {
  const ci = c.s.cups.findIndex((k) => k.id === c.s.selectedCupId);
  const cup = c.s.cups[ci];
  if (!cup?.part) return;
  const part = cup.part;
  const { part: _, ...rest } = cup;
  c.s.cups[ci] = rest;
  doStep(c, part, true);
}

/** Trạng thái coi như phần đang góp của ly đang chọn đã chốt (không sửa state gốc). */
export function settle(s: GameState): GameState {
  const cup = s.cups.find((k) => k.id === s.selectedCupId);
  if (!cup?.part) return s;
  const c: Ctx = {
    s: {
      ...s,
      customers: [...s.customers],
      orders: [...s.orders],
      cups: [...s.cups],
      openDoors: { ...s.openDoors },
      events: [],
    },
    rng: makeRng(s.seed),
  };
  settleSelected(c);
  c.s.events = [];
  return c.s;
}

function doPartStep(
  c: Ctx,
  a: Extract<GameAction, { type: "topping" | "add" | "ice" }>
) {
  const s = c.s;
  const p = performed(a, s.now);
  const ci = s.cups.findIndex((k) => k.id === s.selectedCupId);
  const cup = s.cups[ci];
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  if (!cup || !order || cup.sealed)
    return emit(c, { type: "sfx", name: "wrong" });
  if (s.config.manualDoors && p.item) {
    const door = doorFor(s, p.item);
    if (door && s.openDoors[door] === undefined)
      return emit(c, { type: "sfx", name: "door" }, { type: "vibrate" });
  }

  const prev = cup.part;
  if (
    prev &&
    prev.kind === p.kind &&
    prev.item === p.item &&
    sameAmountUnit(prev.amount, p.amount)
  ) {
    const amount =
      p.kind !== "ice" &&
      prev.amount &&
      p.amount &&
      "n" in prev.amount &&
      "n" in p.amount
        ? { n: prev.amount.n + p.amount.n, unit: p.amount.unit }
        : p.amount;
    s.cups[ci] = { ...cup, part: { ...p, amount } };
    return emit(c, { type: "sfx", name: STEP_SFX[p.kind] });
  }

  settleSelected(c);
  const nextCup = s.cups[ci];
  const matched = nextCup.matched ?? [];
  const hasMatch = order.steps.some(
    (e, i) => !matched.includes(i) && stepMatches(e, p)
  );
  if (hasMatch) {
    s.cups[ci] = { ...nextCup, part: p };
    return emit(c, { type: "sfx", name: STEP_SFX[p.kind] });
  }
  return doStep(c, p);
}

/** Thao tác lên ly đang chọn: so với bước kế, chấm, rồi vẫn ghi vào ly (spec §5.5). */
function doStep(c: Ctx, p: PerformedStep, skipDoorCheck = false) {
  const s = c.s;
  const ci = s.cups.findIndex((k) => k.id === s.selectedCupId);
  const cup = s.cups[ci];
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  if (!cup || !order || (cup.sealed && p.kind !== "shake"))
    return emit(c, { type: "sfx", name: "wrong" });
  // Trà đã múc qua cửa tủ trước đó, lúc rót không bắt mở cửa lại.
  const skipDoor =
    skipDoorCheck ||
    (p.kind === "pour" &&
      p.item !== undefined &&
      INGREDIENTS[p.item].kind === "tea");
  if (s.config.manualDoors && p.item && !skipDoor) {
    const door = doorFor(s, p.item);
    if (door && s.openDoors[door] === undefined)
      return emit(c, { type: "sfx", name: "door" }, { type: "vibrate" });
  }

  const matched = [...(cup.matched ?? [])];
  const open = (i: number) => !matched.includes(i);
  const idx = order.steps.findIndex((e, i) => open(i) && stepMatches(e, p));
  let quality = cup.quality ?? 0;
  if (idx < 0) {
    penalize(c, p.item ? "wrong_item" : "wrong_order", cup.id);
  } else {
    let skippedNonAction = false;
    for (let i = 0; i < idx; i++) {
      if (!open(i)) continue;
      // Thao tác chỉ bị bỏ lỡ khi đã tới lượt nó (trước nó không còn bước thường nào mở).
      if (isActionStep(order.steps[i].kind)) {
        if (skippedNonAction) continue;
        penalize(c, "missed_action", cup.id);
        matched.push(i);
      } else {
        skippedNonAction = true;
      }
    }
    if (skippedNonAction) penalize(c, "wrong_order", cup.id);
    const v = compareAmount(
      order.steps[idx].amount,
      p.amount,
      s.config.tolerance,
      cup.size
    );
    if (v === "wrong") penalize(c, "amount_off", cup.id);
    else quality += v === "ok" ? POINTS.stepOk : POINTS.stepOff;
    matched.push(idx);
  }

  const toPitcher = p.into === "pitcher" && !p.direct;
  const pitcher =
    p.kind === "transfer" ? [] : toPitcher ? [...cup.pitcher, p] : cup.pitcher;
  // Rót thẳng đã vào ly: ca trống thì tự chốt luôn bước đổ ca kế tiếp.
  if (p.direct && idx >= 0 && pitcher.length === 0) {
    const nextIdx = order.steps.findIndex((_, i) => !matched.includes(i));
    if (nextIdx >= 0 && order.steps[nextIdx].kind === "transfer") {
      matched.push(nextIdx);
      quality += POINTS.stepOk;
    }
  }

  s.cups[ci] = {
    ...cup,
    done: [...cup.done, p],
    pitcher,
    sealed: cup.sealed || p.kind === "seal",
    matched,
    quality,
  };
  emit(c, { type: "sfx", name: STEP_SFX[p.kind] });
}

function serve(c: Ctx, cupId: string, customerId: string) {
  const s = c.s;
  const taken = s.cups.find((k) => k.id === cupId);
  const ci = s.customers.findIndex(
    (x) => x.id === customerId && x.state === "waiting"
  );
  const x = s.customers[ci];
  const order = taken && s.orders.find((o) => o.id === taken.orderId);
  if (!taken || !x || !order) return;
  if (order.customerId !== x.id) {
    penalize(c, "wrong_customer", taken.id);
    s.customers[ci] = { ...x, mood: "huh" };
    emit(c, { type: "say", customerId: x.id, situation: "wrong" });
    return;
  }
  if (cupId === s.selectedCupId) settleSelected(c);
  const cup = s.cups.find((k) => k.id === cupId) ?? taken;
  const matched = cup.matched ?? [];
  let missing = !cup.sealed && !order.steps.some((st) => st.kind === "lid");
  let missed = 0;
  order.steps.forEach((st, i) => {
    if (matched.includes(i)) return;
    if (isActionStep(st.kind)) missed++;
    else missing = true;
  });
  // Ly dở đã bị trừ thiếu bước, không cộng thêm từng thao tác chưa tới lượt.
  if (!missing)
    for (let i = 0; i < missed; i++) penalize(c, "missed_action", cup.id);
  removeCup(c, cup.id);
  if (missing) {
    penalize(c, "missing_step", cup.id);
    s.customers[ci] = { ...x, state: "served", mood: "angry", doneAt: s.now };
    emit(
      c,
      { type: "say", customerId: x.id, situation: "wrong" },
      { type: "sfx", name: "angry" }
    );
    return;
  }
  const waited = s.now - x.arrivedAt;
  const speed = Math.round(
    POINTS.speedMax * Math.max(0, 1 - waited / x.patienceMs)
  );
  const points =
    (POINTS.serve + (cup.quality ?? 0) + speed) *
    (x.special ? POINTS.specialTip : 1);
  s.score += points;
  s.served++;
  s.customers[ci] = { ...x, state: "served", mood: "happy", doneAt: s.now };
  emit(
    c,
    { type: "score", points, cupId: cup.id },
    { type: "sfx", name: "serve" },
    { type: "sfx", name: "coin" },
    { type: "say", customerId: x.id, situation: "happy" }
  );
}

/** Kho: cửa mở quá doorOpenLimitMs bị trừ, rồi đếm lại từ đầu (mở tiếp thì trừ tiếp). */
function tickDoors(c: Ctx) {
  const s = c.s;
  if (!s.config.manualDoors) return;
  for (const [door, at] of Object.entries(s.openDoors) as [DoorId, number][]) {
    if (s.now - at <= s.config.doorOpenLimitMs) continue;
    penalize(c, "door_open");
    s.openDoors[door] = s.now;
  }
}

/** Bước kế tiếp người chơi cần làm trên ly (để Dễ làm sáng bước, Vừa hiện vạch đích). */
export function nextStep(
  state: GameState,
  cupId: string
): ResolvedStep | undefined {
  const cup = state.cups.find((k) => k.id === cupId);
  const order = cup && state.orders.find((o) => o.id === cup.orderId);
  if (!order) return undefined;
  const matched = cup.matched ?? [];
  return order.steps.find((_, i) => !matched.includes(i));
}

/** Kết quả ca cho bảng kết quả và kỷ lục. */
export function shiftResult(state: GameState): ShiftResult {
  return {
    difficulty: state.config.difficulty,
    score: state.score,
    served: state.served,
    mistakes: state.mistakes,
    stars: starsFor(state.config.difficulty, state.score),
  };
}
