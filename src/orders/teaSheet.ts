import { shiftText } from "../branches/shifts";
import { formatDate } from "../stock/date";
import {
  localDate,
  localTime,
  stockLots,
  voidedIds,
  type Lot,
  type Movement,
} from "../stock/ledger";
import { round4 } from "../stock/qty";

export type TeaSlot = "ca12" | "ca3";
export type TeaQty = { item_id: string; mfg_date: string | null; qty: number };
export type TeaLine = TeaQty & { slot: TeaSlot };
type TeaLot = Omit<TeaQty, "item_id">;

const SLOTS: TeaSlot[] = ["ca12", "ca3"];
const CA3_START = 4;
const DATES_PER_ROW = 2;

export const isTea = (item: { sheet: unknown }) =>
  (item.sheet as { tea?: unknown } | null)?.tea === true;

export const teaSlot = (iso: string, shifts: string[]): TeaSlot =>
  localTime(iso) >= shiftText(shifts[CA3_START]) ? "ca3" : "ca12";

const ofItem = (movements: Movement[], itemId: string) =>
  movements.filter((m) => m.item_id === itemId);

function byDate(lots: Lot[]): Map<string | null, number> {
  const map = new Map<string | null, number>();
  for (const l of lots)
    map.set(l.mfgDate, round4((map.get(l.mfgDate) ?? 0) + l.qty));
  return map;
}

const dateOrder = (a: string | null, b: string | null) =>
  (a ?? "9999").localeCompare(b ?? "9999");

function fitDates(map: Map<string | null, number>): [string | null, number][] {
  const sorted = [...map].sort((a, b) => dateOrder(a[0], b[0]));
  const extra = sorted.splice(DATES_PER_ROW);
  const last = sorted[DATES_PER_ROW - 1];
  for (const [, qty] of extra) last[1] = round4(last[1] + qty);
  return sorted;
}

function enteredAt(use: Movement, movements: Movement[]): string {
  const undo = movements.find(
    (m) => m.voids_id && m.created_at === use.created_at
  );
  const original = movements.find((m) => m.id === undo?.voids_id);
  return original ? enteredAt(original, movements) : use.created_at;
}

export function teaOutAuto(
  movements: Movement[],
  teaIds: Iterable<string>,
  day: string,
  shifts: string[]
): TeaLine[] {
  const lines: TeaLine[] = [];
  for (const item_id of teaIds) {
    const used: Record<TeaSlot, Lot[]> = { ca12: [], ca3: [] };
    const own = ofItem(movements, item_id);
    stockLots(own, (m, mfgDate, qty) => {
      if (localDate(m.created_at) === day)
        used[teaSlot(enteredAt(m, own), shifts)].push({ mfgDate, qty });
    });
    for (const slot of SLOTS)
      for (const [mfg_date, qty] of fitDates(byDate(used[slot])))
        lines.push({ slot, item_id, mfg_date, qty });
  }
  return lines.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}

const inSlot = (lines: TeaLine[], slot: TeaSlot) =>
  lines.filter((l) => l.slot === slot);

const knownIn = (slot: TeaSlot, saved: TeaLine[], auto: TeaLine[]) => {
  const own = inSlot(saved, slot);
  return own.length > 0 ? own : inSlot(auto, slot);
};

export function teaOut(saved: TeaLine[], auto: TeaLine[]) {
  const missingIn = (lines: TeaLine[]) =>
    SLOTS.filter((slot) => inSlot(lines, slot).length === 0);
  if (saved.length > 0) {
    const lines = SLOTS.flatMap((slot) => knownIn(slot, saved, auto));
    return { source: "manual" as const, lines, missing: missingIn(lines) };
  }
  const missing = missingIn(auto);
  return missing.length > 0
    ? { source: "missing" as const, lines: [], missing }
    : { source: "auto" as const, lines: auto, missing };
}

export function teaSlotPrefill(
  slot: TeaSlot,
  saved: TeaLine[],
  auto: TeaLine[],
  guess: TeaQty[]
): TeaQty[] {
  const own = knownIn(slot, saved, auto);
  if (slot === "ca12" || inSlot(saved, slot).length > 0) return own;
  const ca12 = knownIn("ca12", saved, auto);
  if (ca12.length === 0) return own;
  const recorded = new Set(own.map((l) => l.item_id));
  const rest = teaRemaining(guess, ca12).filter(
    (l) => !recorded.has(l.item_id)
  );
  return [...own, ...rest];
}

export function teaDates(
  movements: Movement[],
  itemId: string,
  day: string
): string[] {
  const own = ofItem(movements, itemId);
  const lots = [
    ...stockLots(own.filter((m) => localDate(m.created_at) < day)),
    ...stockLots(own),
  ].map((l) => l.mfgDate);
  const received = own
    .filter((m) => m.kind === "receive" && localDate(m.created_at) === day)
    .map((m) => m.mfg_date);
  return [...new Set([...lots, ...received])]
    .filter((d): d is string => d !== null && d <= day)
    .sort();
}

export const mfgText = (iso: string, day: string) =>
  iso.slice(0, 4) === day.slice(0, 4)
    ? formatDate(iso).slice(0, 5)
    : formatDate(iso);

export const undatedTeas = (lines: TeaQty[]): string[] => [
  ...new Set(
    lines.filter((l) => l.qty > 0 && l.mfg_date === null).map((l) => l.item_id)
  ),
];

export function teaPayload(lines: TeaQty[]): TeaQty[] {
  const merged = new Map<string, TeaQty>();
  for (const { item_id, mfg_date, qty } of lines) {
    if (qty <= 0) continue;
    const key = `${item_id} ${mfg_date}`;
    const total = round4((merged.get(key)?.qty ?? 0) + qty);
    merged.set(key, { item_id, mfg_date, qty: total });
  }
  return [...merged.values()];
}

export function teaUsedGuess(
  movements: Movement[],
  teaIds: Iterable<string>,
  day: string
): TeaQty[] {
  const guess: TeaQty[] = [];
  for (const item_id of teaIds) {
    const all = ofItem(movements, item_id);
    const voided = voidedIds(all);
    const live = all.filter((m) => !voided.has(m.id));
    const count = live
      .filter((m) => m.kind === "count" && localDate(m.created_at) === day)
      .sort((a, b) => b.seq - a.seq)[0];
    if (!count) continue;
    const upToCount = live.filter((m) => m.seq <= count.seq);
    const available = byDate(
      stockLots(
        upToCount.filter(
          (m) =>
            localDate(m.created_at) < day || !["count", "use"].includes(m.kind)
        )
      )
    );
    const left = byDate(stockLots(upToCount));
    const gone = new Map<string | null, number>();
    for (const [mfg_date, qty] of available) {
      const used = round4(qty - (left.get(mfg_date) ?? 0));
      if (used > 0) gone.set(mfg_date, used);
    }
    for (const [mfg_date, qty] of fitDates(gone))
      guess.push({ item_id, mfg_date, qty });
  }
  return guess;
}

export function teaRemaining(total: TeaQty[], ca12: TeaLine[]): TeaQty[] {
  const left = total.map((t) => ({ ...t }));
  const entered = ca12.map((l) => ({ ...l }));
  for (const sameDate of [true, false])
    for (const line of entered)
      for (const t of left) {
        if (t.item_id !== line.item_id) continue;
        if (sameDate && t.mfg_date !== line.mfg_date) continue;
        const take = Math.min(t.qty, line.qty);
        t.qty = round4(t.qty - take);
        line.qty = round4(line.qty - take);
      }
  return left.filter((t) => t.qty > 0);
}

export function teaStock(
  movements: Movement[],
  teaIds: string[]
): { item_id: string; first: TeaLot | null; rest: TeaLot[] }[] {
  return teaIds.map((item_id) => {
    const lots: TeaLot[] = [
      ...byDate(stockLots(ofItem(movements, item_id))),
    ].map(([mfg_date, qty]) => ({ mfg_date, qty }));
    return { item_id, first: lots[0] ?? null, rest: lots.slice(1) };
  });
}
