import { shiftText } from "../branches/shifts";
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

export const isTea = (item: { sheet: unknown }) =>
  (item.sheet as { tea?: unknown } | null)?.tea === true;

export const teaSlot = (iso: string, shifts: string[]): TeaSlot =>
  localTime(iso) >= shiftText(shifts[4]) ? "ca3" : "ca12";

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

export function teaOutAuto(
  movements: Movement[],
  teaIds: Iterable<string>,
  day: string,
  shifts: string[]
): TeaLine[] {
  const lines: TeaLine[] = [];
  for (const item_id of teaIds) {
    const used: Record<TeaSlot, Lot[]> = { ca12: [], ca3: [] };
    stockLots(ofItem(movements, item_id), (m, mfgDate, qty) => {
      if (localDate(m.created_at) === day)
        used[teaSlot(m.created_at, shifts)].push({ mfgDate, qty });
    });
    for (const slot of SLOTS)
      for (const [mfg_date, qty] of [...byDate(used[slot])].sort((a, b) =>
        dateOrder(a[0], b[0])
      ))
        lines.push({ slot, item_id, mfg_date, qty });
  }
  return lines.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}

export function teaOut(saved: TeaLine[], auto: TeaLine[]) {
  const missingIn = (lines: TeaLine[]) =>
    SLOTS.filter((slot) => !lines.some((l) => l.slot === slot));
  if (saved.length > 0)
    return {
      source: "manual" as const,
      lines: saved,
      missing: missingIn(saved),
    };
  const missing = missingIn(auto);
  return missing.length > 0
    ? { source: "missing" as const, lines: [], missing }
    : { source: "auto" as const, lines: auto, missing };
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
            localDate(m.created_at) < day ||
            !["count", "adjust", "use"].includes(m.kind)
        )
      )
    );
    const left = byDate(stockLots(upToCount));
    for (const [mfg_date, qty] of available) {
      const used = round4(qty - (left.get(mfg_date) ?? 0));
      if (used > 0) guess.push({ item_id, mfg_date, qty: used });
    }
  }
  return guess;
}

export function teaRemaining(total: TeaQty[], ca12: TeaLine[]): TeaQty[] {
  return total
    .map((t) => ({
      ...t,
      qty: round4(
        ca12
          .filter((l) => l.item_id === t.item_id && l.mfg_date === t.mfg_date)
          .reduce((rest, l) => rest - l.qty, t.qty)
      ),
    }))
    .filter((t) => t.qty > 0);
}

export function teaStock(movements: Movement[], teaIds: string[]) {
  return teaIds.map((item_id) => {
    const lots: TeaLot[] = [
      ...byDate(stockLots(ofItem(movements, item_id))),
    ].map(([mfg_date, qty]) => ({ mfg_date, qty }));
    return { item_id, first: lots[0] ?? null, rest: lots.slice(1) };
  });
}
