import { normalizeVi } from "../catalog/search";
import type { Tables } from "../lib/database.types";
import { addDuration, lotExpiry, needsMfgDate } from "../stock/expiry";
import {
  groupByItem,
  localDate,
  stockLots,
  voidedIds,
  type Movement,
} from "../stock/ledger";
import { round4 } from "../stock/qty";
import {
  periodDays,
  stockDay,
  itemUsage,
  weekdayIndex,
  type ItemUsage,
} from "../stock/usage";
import type { OrderLine } from "./orders";

const RATE_DAYS = 14;
const WEEKDAY_DAYS = 56;
const MIN_DAYS = 7;
const SCORE_DAYS = 14;
const DEFAULT_LEAD = 2;
const LATER_DAYS = 2;
const SAFETY_FACTOR = 1.28;
const HABIT_ORDERS = 10;
const HABIT_MIN = 5;
const DAY_MS = 86_400_000;
// shortcut: loại Đóng gói theo tên Nhóm; đổi tên Nhóm này thì phải sửa ở đây.
const EXCLUDED_GROUP = "dong goi";
// shortcut: nhịp đặt hàng chung cho mọi quán; khi có quán đặt khác nhịp thì chuyển vào cài đặt quán.
const ORDER_EVERY = 2;
const ORDER_RHYTHM_SINCE = "2026-12-30";
// shortcut: nhận ra trà không đường theo tên món; đổi cách đặt tên thì phải sửa ở đây.
const UNSWEETENED_TEA = /^tra .*khong duong/;
const UNSWEETENED_SPARE = 0.5;

export type Batch = { qty: number; last: string | null };
export type Arrival = Batch & { day: string };

export type Plan = {
  batches: Batch[];
  arrivals: Arrival[];
  days: string[];
  demand: (day: string) => number;
  safety: number;
  fresh: string | null;
  arrival: string;
  cautious: number;
  step: number;
  most?: number | null;
};

export type Suggestion = {
  qty: number;
  consider: boolean;
  capped: boolean;
  limited: boolean;
  have: number;
  wasted: number;
};

const total = (batches: Batch[]) =>
  round4(batches.reduce((sum, b) => sum + b.qty, 0));
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

function consume(batches: Batch[], amount: number): number {
  const oldestFirst = [...batches].sort((a, b) =>
    (a.last ?? "9").localeCompare(b.last ?? "9")
  );
  let rest = amount;
  for (const batch of oldestFirst) {
    const take = Math.min(rest, batch.qty);
    batch.qty = round4(batch.qty - take);
    rest = round4(rest - take);
  }
  return rest;
}

function expire(batches: Batch[], before: string): number {
  let lost = 0;
  for (const batch of batches)
    if (batch.last !== null && batch.last < before) {
      lost = round4(lost + batch.qty);
      batch.qty = 0;
    }
  return lost;
}

export function planQty(plan: Plan): Suggestion {
  const stock = plan.batches.map((b) => ({ ...b }));
  const have = round4(total(plan.batches) + total(plan.arrivals));
  let arriving = [...plan.arrivals];
  let wasted = 0;
  let wastedBefore = 0;
  let lost = 0;
  let older: number | null = null;
  let needed = plan.safety;
  for (const day of plan.days) {
    wasted = round4(wasted + expire(stock, day));
    stock.push(
      ...arriving
        .filter((a) => a.day <= day)
        .map(({ qty, last }) => ({ qty, last }))
    );
    arriving = arriving.filter((a) => a.day > day);
    if (older === null && day >= plan.arrival) {
      older = total(stock);
      wastedBefore = wasted;
    }
    const demand = plan.demand(day);
    needed += demand;
    const unmet = consume(stock, demand);
    if (day < plan.arrival) lost = round4(lost + unmet);
  }
  const end = plan.days[plan.days.length - 1];
  const dying = (b: Batch) =>
    b.last !== null && end !== undefined && b.last <= end;
  wasted = round4(wasted + total(stock.filter(dying)));
  const missing = needed - lost - (have - wasted);
  let qty = Math.max(0, Math.ceil((missing - 0.2) / plan.step)) * plan.step;
  let consider = false;
  let capped = false;
  if (qty > 0 && plan.fresh !== null) {
    const usable = plan.cautious * (daysBetween(plan.arrival, plan.fresh) + 1);
    if (usable < plan.step) {
      qty = 0;
      consider = true;
    } else {
      const used = Math.max(0, (older ?? 0) - (wasted - wastedBefore));
      const room =
        Math.max(0, Math.floor((usable - used) / plan.step)) * plan.step;
      capped = room < qty;
      qty = Math.min(qty, room);
    }
  }
  const most = plan.most ?? Infinity;
  const limited = qty > most;
  if (limited) qty = Math.floor(most / plan.step) * plan.step;
  return { qty, consider, capped, limited, have, wasted };
}

export function orderLimit(sheet: unknown): number | null {
  const most = Number((sheet as { max_order?: unknown } | null)?.max_order);
  return most > 0 ? most : null;
}

export const safetyStock = (rate: number, spread: number, days: number) =>
  rate > 0 ? Math.max(1, SAFETY_FACTOR * spread * Math.sqrt(days)) : 0;

const spareFor = (item: { name: string }, model: Model, days: number) =>
  UNSWEETENED_TEA.test(normalizeVi(item.name))
    ? model.rate > 0
      ? UNSWEETENED_SPARE
      : 0
    : safetyStock(model.rate, model.spread, days);

export function orderStep(past: number[], caseSize: number | null): number {
  if (!caseSize || past.length < 5) return 1;
  const whole = past.filter((q) => q % caseSize === 0).length;
  return whole / past.length >= 0.8 ? caseSize : 1;
}

type PlacedOrder = { id: string; placed_at: string | null };
type GroupOrder = PlacedOrder & { group_id: string };
type Receipt = { order_line_id: string; created_at: string };

export function leadDays(
  orders: PlacedOrder[],
  lines: OrderLine[],
  receipts: Receipt[]
): number {
  const placed = new Map(orders.map((o) => [o.id, o.placed_at]));
  const orderOf = new Map(lines.map((l) => [l.id, l.order_id]));
  const waits = receipts.flatMap((r) => {
    const at = placed.get(orderOf.get(r.order_line_id) ?? "");
    return at ? [daysBetween(stockDay(at), stockDay(r.created_at))] : [];
  });
  if (waits.length === 0) return DEFAULT_LEAD;
  return Math.min(4, Math.max(1, median(waits)));
}

export function reviewDays(orders: GroupOrder[], groupId: string): number {
  const days = [
    ...new Set(
      orders.flatMap((o) =>
        o.group_id === groupId && o.placed_at ? [stockDay(o.placed_at)] : []
      )
    ),
  ].sort();
  const gaps = days.slice(1).map((day, i) => daysBetween(days[i], day));
  return gaps.length > 0 ? Math.min(7, median(gaps)) : 1;
}

export function nextOrderDay(orders: PlacedOrder[], today: string): string {
  const last = orders
    .flatMap((o) => (o.placed_at ? [stockDay(o.placed_at)] : []))
    .filter((day) => day >= ORDER_RHYTHM_SINCE && day <= today)
    .sort()
    .at(-1);
  if (!last || last === today) return today;
  const next = addDuration(last, ORDER_EVERY, "day");
  return next > today ? next : today;
}

export function realDemand(usage: ItemUsage | undefined) {
  const stocked = [...(usage?.used ?? [])].flatMap(([day, used]) =>
    usage!.empty.has(day) ? [] : [used]
  );
  const usual = stocked.length > 0 ? round4(mean(stocked)) : 0;
  return (day: string): number => {
    const used = usage?.used.get(day);
    if (used === undefined) return usual;
    return usage!.empty.has(day) ? Math.max(used, usual) : used;
  };
}

export function calmSpike(values: number[]): number[] {
  const [, second] = [...values].sort((a, b) => b - a);
  return values.filter((v) => v > 0).length >= MIN_DAYS
    ? values.map((v) => Math.min(v, second))
    : values;
}

export function habit(gaps: number[], rate: number, ranOut: boolean): number {
  if (gaps.length < HABIT_MIN) return 0;
  const sorted = [...gaps].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const usual =
    (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2;
  const limit = Math.max(1, rate);
  return Math.min(limit, Math.max(ranOut ? 0 : -limit / 2, usual));
}

export type Model = {
  rate: number;
  spread: number;
  demand: (day: string) => number;
};

function weekdayFactors(
  usage: Map<string, ItemUsage>,
  groupIds: string[],
  today: string
): number[] {
  const levels = periodDays(today, WEEKDAY_DAYS).flatMap((day) => {
    const values = groupIds.flatMap((id) => usage.get(id)?.used.get(day) ?? []);
    return values.length > 0 ? [{ day, level: mean(values) }] : [];
  });
  const calmLevels = calmSpike(levels.map((d) => d.level));
  const groupDays = levels.map(({ day }, i) => ({ day, level: calmLevels[i] }));
  const overall =
    groupDays.length > 0 ? mean(groupDays.map((d) => d.level)) : 0;
  return Array.from({ length: 7 }, (_, weekday) => {
    const same = groupDays
      .filter((d) => weekdayIndex(d.day) === weekday)
      .map((d) => d.level);
    if (same.length === 0 || overall <= 0) return 1;
    return 1 + (mean(same) / overall - 1) * (same.length / (same.length + 4));
  });
}

export function learn(
  usage: Map<string, ItemUsage>,
  groupIds: string[],
  itemId: string,
  today: string,
  factors = weekdayFactors(usage, groupIds, today)
): Model | null {
  const own = usage.get(itemId);
  if (!own) return null;
  const measured = periodDays(today, RATE_DAYS).filter((day) =>
    own.used.has(day)
  );
  if (measured.length < MIN_DAYS) return null;
  const calm = calmSpike(measured.map((day) => own.used.get(day)!));
  const known = measured.map((day, i) => ({
    day,
    used: calm[i],
    empty: own.empty.has(day),
  }));
  const stocked = known.filter((k) => !k.empty).map((k) => k.used);
  const floor = stocked.length > 0 ? mean(stocked) : 0;
  const rate = round4(
    mean(known.map((k) => (k.empty ? Math.max(k.used, floor) : k.used)))
  );

  const demand = (day: string) => round4(rate * factors[weekdayIndex(day)]);
  const misses = known
    .filter((k) => !k.empty)
    .map((k) => (k.used - demand(k.day)) ** 2);
  const spread = misses.length > 0 ? round4(Math.sqrt(mean(misses))) : 0;
  return { rate, spread, demand };
}

export type ReplayItem = Pick<
  Tables<"items">,
  | "id"
  | "group_id"
  | "name"
  | "unit"
  | "is_hidden"
  | "case_size"
  | "track_mfg_date"
  | "shelf_life"
  | "shelf_life_unit"
  | "shelf_life_from_receipt_days"
> &
  Partial<
    Pick<
      Tables<"items">,
      "shelf_life_after_open" | "shelf_life_after_open_unit" | "sheet"
    >
  >;

export type ReplayData = {
  groups: { id: string; name: string }[];
  items: ReplayItem[];
  movements: Movement[];
  orders: GroupOrder[];
  lines: OrderLine[];
  receipts: Receipt[];
};

export type Row = Suggestion & {
  itemId: string;
  actual: number;
  incoming: number;
  rate: number;
  shelfDays: number | null;
  estimated: boolean;
};
export type Moment = {
  day: string;
  at: string;
  groupId: string;
  lead: number;
  rows: Row[];
};
export type Result = { stockouts: number; wasted: number; stock: number };
export type Replay = {
  moments: Moment[];
  score: {
    days: number;
    lastDay: string;
    items: number;
    suggested: Result;
    actual: Result;
  };
};

const expiryItem = (item: ReplayItem) => ({
  shelf_life: item.shelf_life,
  shelf_life_unit: item.shelf_life_unit,
  shelf_life_from_receipt_days: item.shelf_life_from_receipt_days,
  shelf_life_after_open: item.shelf_life_after_open ?? null,
  shelf_life_after_open_unit: item.shelf_life_after_open_unit ?? "day",
});

function batchesOf(item: ReplayItem, movements: Movement[]): Batch[] {
  const estimate = item.shelf_life_unit === "day";
  return stockLots(movements).map((lot) => ({
    qty: lot.qty,
    last: lotExpiry(
      estimate && !lot.mfgDate
        ? { ...lot, mfgDate: lot.enteredOn ?? null }
        : lot,
      expiryItem(item)
    ),
  }));
}

function ageAtReceipt(item: ReplayItem, movements: Movement[]): number {
  const ages = movements.flatMap((m) =>
    m.kind === "receive" && m.mfg_date
      ? [daysBetween(m.mfg_date, localDate(m.created_at))]
      : []
  );
  if (ages.length > 0) return median(ages.slice(-30));
  return needsMfgDate(item) ? 1 : 0;
}

const freshLast = (item: ReplayItem, arrival: string, age: number) =>
  lotExpiry(
    {
      qty: 1,
      mfgDate: addDuration(arrival, -age, "day"),
      enteredOn: arrival,
    },
    expiryItem(item)
  );

function once<T>(make: (key: string) => T) {
  const made = new Map<string, T>();
  return (key: string): T => {
    if (!made.has(key)) made.set(key, make(key));
    return made.get(key)!;
  };
}

const before = (at: string) => (iso: string | null) =>
  iso !== null && Date.parse(iso) < Date.parse(at);

function knownAt(data: ReplayData, past: (iso: string | null) => boolean) {
  const movements = data.movements.filter((m) => past(m.created_at));
  const orders = data.orders.filter((o) => past(o.placed_at));
  const receipts = data.receipts.filter((r) => past(r.created_at));
  const placed = new Map(orders.map((o) => [o.id, o.placed_at!]));
  const lines = data.lines.filter((l) => placed.has(l.order_id));
  const received = new Set(receipts.map((r) => r.order_line_id));
  const byItem = groupByItem(movements);
  const usage = new Map<string, ItemUsage>();
  const placedDay = new Map(orders.map((o) => [o.id, stockDay(o.placed_at!)]));
  return {
    placedDay,
    reviewOf: once((groupId) => reviewDays(orders, groupId)),
    factors: new Map<string, number[]>(),
    ages: new Map<string, number>(),
    firstOrders: once((groupId) => {
      const firstAt = new Map<string, string>();
      for (const o of orders) {
        if (o.group_id !== groupId) continue;
        const day = placedDay.get(o.id)!;
        const at = firstAt.get(day);
        if (!at || o.placed_at! < at) firstAt.set(day, o.placed_at!);
      }
      return [...firstAt].sort(([a], [b]) => a.localeCompare(b));
    }),
    movements: byItem,
    usageOf: (ids: string[]) => {
      for (const id of ids)
        if (!usage.has(id) && byItem.has(id))
          usage.set(id, itemUsage(byItem.get(id)!));
      return usage;
    },
    orders,
    lead: leadDays(orders, lines, receipts),
    lines,
    placed,
    receivedAt: new Map(receipts.map((r) => [r.order_line_id, r.created_at])),
    open: lines.filter((l) => !received.has(l.id)),
  };
}
type Known = ReturnType<typeof knownAt>;

function ageOf(item: ReplayItem, known: Known): number {
  const age =
    known.ages.get(item.id) ??
    ageAtReceipt(item, known.movements.get(item.id) ?? []);
  known.ages.set(item.id, age);
  return age;
}

function modelOf(
  item: ReplayItem,
  groupIds: string[],
  known: Known,
  today: string
): Model | null {
  const usage = known.usageOf(groupIds);
  const key = `${item.group_id} ${today}`;
  const factors =
    known.factors.get(key) ?? weekdayFactors(usage, groupIds, today);
  known.factors.set(key, factors);
  return learn(usage, groupIds, item.id, today, factors);
}

function arrivalsOf(
  item: ReplayItem,
  known: Known,
  earliest: string,
  open = known.open
): Arrival[] {
  const age = ageOf(item, known);
  return open
    .filter((l) => l.item_id === item.id)
    .map((l) => {
      const due = addDuration(
        known.placedDay.get(l.order_id)!,
        known.lead,
        "day"
      );
      const day = due > earliest ? due : earliest;
      return { day, qty: l.qty, last: freshLast(item, day, age) };
    });
}

type Stock = { batches: Batch[]; arrivals: Arrival[] };

function planFor(
  item: ReplayItem,
  known: Known,
  state: Stock,
  today: string,
  from: string,
  model: Model,
  extra = 0,
  placed = 0
) {
  const limit = orderLimit(item.sheet);
  const arrival = addDuration(today, known.lead, "day");
  const review =
    today >= ORDER_RHYTHM_SINCE ? ORDER_EVERY : known.reviewOf(item.group_id);
  const end = addDuration(arrival, review, "day");
  const days = periodDays(end, daysBetween(from, end) + 1);
  const age = ageOf(item, known);
  return planQty({
    ...state,
    days,
    demand: model.demand,
    safety: Math.max(0, spareFor(item, model, days.length) + extra),
    fresh: freshLast(item, arrival, age),
    arrival,
    cautious: model.rate,
    step: orderStep(
      known.lines.filter((l) => l.item_id === item.id).map((l) => l.qty),
      item.case_size
    ),
    most: limit && Math.max(0, limit - placed),
  });
}

const placedQty = (item: ReplayItem, known: Known, day: string) =>
  known.lines
    .filter(
      (l) => l.item_id === item.id && known.placedDay.get(l.order_id) === day
    )
    .reduce((sum, l) => sum + l.qty, 0);

function pastGaps(
  item: ReplayItem,
  groupIds: string[],
  known: Known,
  today: string
): number[] {
  const voided = voidedIds(known.movements.get(item.id) ?? []);
  const own = (known.movements.get(item.id) ?? []).map((m) => ({
    m,
    at: Date.parse(m.created_at),
    counted:
      m.kind === "count" && !voided.has(m.id) ? stockDay(m.created_at) : null,
  }));
  const lines = known.lines.filter((l) => l.item_id === item.id);
  return known
    .firstOrders(item.group_id)
    .filter(
      ([day]) =>
        day < today && (today < ORDER_RHYTHM_SINCE || day >= ORDER_RHYTHM_SINCE)
    )
    .slice(-HABIT_ORDERS)
    .flatMap(([day, at]) => {
      const past = before(at);
      const seen = own.filter((x) => x.at < Date.parse(at));
      const counted = seen
        .flatMap((x) => x.counted ?? [])
        .sort()
        .at(-1);
      if (!counted || daysBetween(counted, day) > 1) return [];
      const model = modelOf(item, groupIds, known, counted);
      if (!model) return [];
      const from = addDuration(counted, 1, "day");
      const open = lines.filter(
        (l) =>
          past(known.placed.get(l.order_id)!) &&
          !past(known.receivedAt.get(l.id) ?? null)
      );
      const { qty } = planFor(
        item,
        known,
        {
          batches: batchesOf(
            item,
            seen.map((x) => x.m)
          ),
          arrivals: arrivalsOf(item, known, from, open),
        },
        day,
        from,
        model
      );
      return [round4(placedQty(item, known, day) - qty)];
    });
}

type Learned = { model: Model; extra: number };

function learnItem(
  item: ReplayItem,
  groupIds: string[],
  known: Known,
  today: string
): Learned | null {
  const model = modelOf(item, groupIds, known, today);
  if (!model) return null;
  const empty = known.usageOf(groupIds).get(item.id)!.empty;
  const extra = habit(
    pastGaps(item, groupIds, known, today),
    model.rate,
    periodDays(today, RATE_DAYS).some((day) => empty.has(day))
  );
  return { model, extra };
}

function orderOn(
  item: ReplayItem,
  known: Known,
  { model, extra }: Learned,
  state: Stock,
  day: string,
  from: string
) {
  const placed = placedQty(item, known, day);
  const plain = planFor(item, known, state, day, from, model, 0, placed);
  const plan = planFor(item, known, state, day, from, model, extra, placed);
  return {
    ...plan,
    rate: model.rate,
    learned: round4(plan.qty - plain.qty),
  };
}

function suggest(
  item: ReplayItem,
  groupIds: string[],
  known: Known,
  state: Stock,
  today: string,
  from: string
) {
  const learned = learnItem(item, groupIds, known, today);
  return learned && orderOn(item, known, learned, state, today, from);
}

function passDay(state: Stock, day: string, demand: Model["demand"]): Stock {
  const batches = [
    ...state.batches,
    ...state.arrivals.filter((a) => a.day <= day),
  ].map(({ qty, last }) => ({ qty, last }));
  expire(batches, day);
  consume(batches, demand(day));
  expire(batches, addDuration(day, 1, "day"));
  return { batches, arrivals: state.arrivals.filter((a) => a.day > day) };
}

function orderable(data: ReplayData) {
  const groups = data.groups.filter(
    (g) => normalizeVi(g.name) !== EXCLUDED_GROUP
  );
  const items = data.items.filter(
    (i) => !i.is_hidden && groups.some((g) => g.id === i.group_id)
  );
  const idsOf = (groupId: string) =>
    items.filter((i) => i.group_id === groupId).map((i) => i.id);
  return { groups, items, idsOf };
}

function liveCounts(movements: Movement[]) {
  const voided = voidedIds(movements);
  return movements.filter((m) => m.kind === "count" && !voided.has(m.id));
}

const latestCount = (movements: Movement[]) =>
  liveCounts(movements)
    .map((m) => stockDay(m.created_at))
    .sort()
    .at(-1);

export type ForecastRow = Suggestion & {
  itemId: string;
  groupId: string;
  onHand: number;
  incoming: number;
  rate: number;
  learned: number;
  shelfDays: number | null;
  estimated: boolean;
  countedOn: string | null;
  guessed: boolean;
};

export type ForecastDay = {
  day: string;
  ordering: boolean;
  rows: ForecastRow[];
};
export type Forecast = ForecastDay & {
  countedOn: string | null;
  nextOrder: string;
  later: ForecastDay[];
  unknown: number;
};

export function forecast(data: ReplayData, now: string): Forecast {
  const { groups, items, idsOf } = orderable(data);
  const known = knownAt(data, (iso) => iso !== null);
  const day = stockDay(now);
  const days = Array.from({ length: LATER_DAYS + 1 }, (_, n) =>
    addDuration(day, n, "day")
  );
  const nextOrder = nextOrderDay(
    known.orders.filter((o) => groups.some((g) => g.id === o.group_id)),
    day
  );
  const isOrderDay = (d: string) =>
    d >= nextOrder && daysBetween(nextOrder, d) % ORDER_EVERY === 0;
  const perItem = items.flatMap((item): ForecastRow[][] => {
    const own = known.movements.get(item.id) ?? [];
    const countedOn = latestCount(own) ?? null;
    let from = addDuration(countedOn ?? addDuration(day, -1, "day"), 1, "day");
    const learned = learnItem(item, idsOf(item.group_id), known, day);
    if (!learned) return [];
    let state: Stock = {
      batches: batchesOf(item, own),
      arrivals: arrivalsOf(item, known, from),
    };
    const fixed = {
      itemId: item.id,
      groupId: item.group_id,
      shelfDays: item.shelf_life_unit === "day" ? item.shelf_life : null,
      estimated:
        item.shelf_life_unit === "day" &&
        item.shelf_life !== null &&
        stockLots(own).some((lot) => !lot.mfgDate),
      countedOn,
    };
    return [
      days.map((orderDay) => {
        const guessed = orderDay > day;
        while (guessed && from <= orderDay) {
          state = passDay(state, from, learned.model.demand);
          from = addDuration(from, 1, "day");
        }
        const planned = orderOn(item, known, learned, state, orderDay, from);
        const order = isOrderDay(orderDay)
          ? planned
          : {
              ...planned,
              qty: 0,
              consider: false,
              capped: false,
              limited: false,
              learned: 0,
            };
        const row = {
          ...fixed,
          ...order,
          guessed,
          onHand: total(state.batches),
          incoming: total(state.arrivals),
        };
        if (order.qty > 0) {
          const arrival = addDuration(orderDay, known.lead, "day");
          const last = freshLast(item, arrival, ageOf(item, known));
          state = {
            ...state,
            arrivals: [
              ...state.arrivals,
              { day: arrival, qty: order.qty, last },
            ],
          };
        }
        return row;
      }),
    ];
  });
  const [today, ...later] = days.map((orderDay, n) => ({
    day: orderDay,
    ordering: isOrderDay(orderDay),
    rows: perItem.map((rows) => rows[n]),
  }));
  return {
    ...today,
    later,
    nextOrder,
    countedOn: latestCount(data.movements) ?? null,
    unknown: items.length - perItem.length,
  };
}

export function replay(data: ReplayData): Replay {
  const empty = () => ({ stockouts: 0, wasted: 0, stock: 0 });
  const suggested = empty();
  const actual = empty();
  const { groups, items, idsOf } = orderable(data);

  const voided = voidedIds(data.movements);
  const lastDay = latestCount(data.movements);
  if (!lastDay)
    return {
      moments: [],
      score: { days: 0, lastDay: "", items: 0, suggested, actual },
    };
  const window = periodDays(lastDay, SCORE_DAYS);

  const firstOrder = new Map<
    string,
    { day: string; at: string; groupId: string }
  >();
  for (const o of data.orders) {
    if (!o.placed_at || !groups.some((g) => g.id === o.group_id)) continue;
    const day = stockDay(o.placed_at);
    if (day < window[0]) continue;
    const key = `${day}|${o.group_id}`;
    const first = firstOrder.get(key);
    if (!first || Date.parse(o.placed_at) < Date.parse(first.at))
      firstOrder.set(key, { day, at: o.placed_at, groupId: o.group_id });
  }
  const orderById = new Map(data.orders.map((o) => [o.id, o]));
  const orderedOn = (day: string, itemId: string) =>
    round4(
      data.lines
        .filter((l) => {
          const at = orderById.get(l.order_id)?.placed_at;
          return l.item_id === itemId && at && stockDay(at) === day;
        })
        .reduce((sum, l) => sum + l.qty, 0)
    );

  const knownCache = new Map<string, Known>();
  const at = (iso: string) => {
    const cached = knownCache.get(iso) ?? knownAt(data, before(iso));
    knownCache.set(iso, cached);
    return cached;
  };
  const moments: Moment[] = [...firstOrder.values()]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((moment) => {
      const known = at(moment.at);
      const rows = items
        .filter((i) => i.group_id === moment.groupId)
        .flatMap((item) => {
          const own = known.movements.get(item.id) ?? [];
          const counted = own
            .filter((m) => m.kind === "count")
            .map((m) => stockDay(m.created_at))
            .sort()
            .at(-1);
          const from = addDuration(
            counted ?? addDuration(moment.day, -1, "day"),
            1,
            "day"
          );
          const arrivals = arrivalsOf(item, known, from);
          const result = suggest(
            item,
            idsOf(item.group_id),
            known,
            { batches: batchesOf(item, own), arrivals },
            moment.day,
            from
          );
          return result
            ? [
                {
                  itemId: item.id,
                  qty: result.qty,
                  consider: result.consider,
                  capped: result.capped,
                  limited: result.limited,
                  shelfDays:
                    item.shelf_life_unit === "day" ? item.shelf_life : null,
                  estimated:
                    item.shelf_life_unit === "day" &&
                    item.shelf_life !== null &&
                    stockLots(own).some((lot) => !lot.mfgDate),
                  have: result.have,
                  wasted: result.wasted,
                  rate: result.rate,
                  incoming: total(arrivals),
                  actual: orderedOn(moment.day, item.id),
                },
              ]
            : [];
        });
      return { ...moment, lead: known.lead, rows };
    })
    .filter((m) => m.rows.length > 0);

  const startsAt = `${window[0]}T07:00:00+07:00`;
  const start = at(startsAt);
  const usage = new Map(
    [...groupByItem(data.movements)].map(([id, list]) => [id, itemUsage(list)])
  );
  const movements = groupByItem(data.movements);
  const scored = new Set(moments.flatMap((m) => m.rows.map((r) => r.itemId)));

  for (const item of items.filter((i) => scored.has(i.id))) {
    const own = (movements.get(item.id) ?? []).filter((m) => !voided.has(m.id));
    const real = usage.get(item.id);
    const demand = realDemand(real);
    const closing = new Map(
      own
        .filter((m) => m.kind === "count")
        .sort((a, b) => a.seq - b.seq)
        .map((m) => [stockDay(m.created_at), m.qty])
    );
    const firstCount = [...closing.keys()].sort()[0];
    let stock = batchesOf(item, start.movements.get(item.id) ?? []);
    let pending = arrivalsOf(item, start, window[0]);
    let counted = total(stock);
    for (const day of window) {
      if (firstCount === undefined || day <= firstCount) {
        const next = addDuration(day, 1, "day");
        const known = at(`${next}T07:00:00+07:00`);
        stock = batchesOf(item, known.movements.get(item.id) ?? []);
        pending = arrivalsOf(item, known, next);
        counted = closing.get(day) ?? total(stock);
        continue;
      }
      stock.push(...pending.filter((a) => a.day <= day));
      pending = pending.filter((a) => a.day > day);
      consume(stock, demand(day));
      const moment = firstOrder.get(`${day}|${item.group_id}`);
      if (moment) {
        const known = at(moment.at);
        const result = suggest(
          item,
          idsOf(item.group_id),
          known,
          { batches: stock, arrivals: pending },
          day,
          addDuration(day, 1, "day")
        );
        const qty = result ? result.qty : orderedOn(day, item.id);
        if (qty > 0) {
          const arrival = addDuration(day, known.lead, "day");
          const age = ageOf(item, known);
          pending.push({
            day: arrival,
            qty,
            last: freshLast(item, arrival, age),
          });
        }
      }
      const left = total(stock);
      suggested.wasted = round4(
        suggested.wasted + expire(stock, addDuration(day, 1, "day"))
      );
      counted = closing.get(day) ?? counted;
      actual.wasted = round4(actual.wasted + (real?.discarded.get(day) ?? 0));
      if (left <= 0) suggested.stockouts += 1;
      suggested.stock += left / window.length;
      if (counted <= 0) actual.stockouts += 1;
      actual.stock += counted / window.length;
    }
  }
  suggested.stock = round4(suggested.stock);
  actual.stock = round4(actual.stock);
  return {
    moments,
    score: {
      days: window.length,
      lastDay,
      items: scored.size,
      suggested,
      actual,
    },
  };
}
