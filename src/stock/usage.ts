import {
  groupByItem,
  localDate,
  RESET_HOUR_MS,
  stockLots,
  voidedIds,
  type Movement,
} from "./ledger";
import { normalizeVi } from "../catalog/search";
import { round4 } from "./qty";

const DAY_MS = 86_400_000;
const CUPS_PER_SLEEVE = 25;
const MERGE_REACH_DAYS = 4;

export type ItemUsage = {
  used: Map<string, number>;
  discarded: Map<string, number>;
  empty: Set<string>;
};

export const stockDay = (iso: string) =>
  localDate(new Date(Date.parse(iso) - RESET_HOUR_MS).toISOString());

export const weekdayIndex = (day: string) =>
  (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
const dayText = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

type Close = { day: number; qty: number; inflow: number };
type Span = {
  last: number;
  days: number;
  used: number | null;
  emptyDays: number[];
};

const rate = (s: Span) => s.used! / s.days;

function mergeNegatives(spans: Span[]): Span[] {
  const result = [...spans];
  for (;;) {
    const i = result.findIndex((s) => s.used !== null && s.used < 0);
    if (i < 0) return result;
    let from = i;
    let to = i;
    let used = result[i].used!;
    let added = 0;
    while (used < 0) {
      const next = [from - 1, to + 1]
        .filter(
          (n) =>
            result[n]?.used != null &&
            added + result[n].days <= MERGE_REACH_DAYS
        )
        .sort((a, b) => rate(result[b]) - rate(result[a]))[0];
      if (next === undefined) break;
      used = round4(used + result[next].used!);
      added += result[next].days;
      from = Math.min(from, next);
      to = Math.max(to, next);
    }
    if (used < 0) {
      result[i] = { ...result[i], used: null };
      continue;
    }
    const merged = result.slice(from, to + 1);
    result.splice(from, merged.length, {
      last: result[to].last,
      days: merged.reduce((n, s) => n + s.days, 0),
      used,
      emptyDays: merged.flatMap((s) => s.emptyDays),
    });
  }
}

export function itemUsage(movements: Movement[]): ItemUsage {
  const sorted = [...movements].sort((a, b) => a.seq - b.seq);
  const voided = voidedIds(sorted);
  const removed = new Map<string, number>();
  stockLots(sorted, undefined, (m, qty) => removed.set(m.id, qty));

  const discarded = new Map<string, number>();
  const closes: Close[] = [];
  let inflow = 0;
  for (const m of sorted) {
    if (voided.has(m.id)) continue;
    if (m.kind === "receive") inflow = round4(inflow + m.qty);
    else if (m.kind === "return_damaged" || m.kind === "discard") {
      const qty = removed.get(m.id) ?? 0;
      inflow = round4(inflow - qty);
      if (m.kind === "discard" && qty > 0) {
        const day = stockDay(m.created_at);
        discarded.set(day, round4((discarded.get(day) ?? 0) + qty));
      }
    } else if (m.kind === "count" || m.kind === "adjust") {
      const day = dayNumber(stockDay(m.created_at));
      const last = closes[closes.length - 1];
      if (last?.day === day) {
        last.qty = m.qty;
        last.inflow = round4(last.inflow + inflow);
      } else closes.push({ day, qty: m.qty, inflow });
      inflow = 0;
    }
  }

  const spans = closes.slice(1).map((close, i) => ({
    last: close.day,
    days: close.day - closes[i].day,
    used: round4(closes[i].qty + close.inflow - close.qty),
    emptyDays: close.qty === 0 ? [close.day] : [],
  }));
  const used = new Map<string, number>();
  const empty = new Set<string>();
  for (const span of mergeNegatives(spans)) {
    if (span.used === null) continue;
    for (let n = span.last - span.days + 1; n <= span.last; n++)
      used.set(dayText(n), round4(span.used / span.days));
    for (const day of span.emptyDays) empty.add(dayText(day));
  }
  return { used, discarded, empty };
}

export function usageByItem(movements: Movement[]): Map<string, ItemUsage> {
  return new Map(
    [...groupByItem(movements)].map(([id, list]) => [id, itemUsage(list)])
  );
}

export const periodDays = (last: string, length: number) =>
  Array.from({ length }, (_, i) => dayText(dayNumber(last) - length + 1 + i));

export const previousDays = (days: string[]) =>
  periodDays(days[0], days.length + 1).slice(0, -1);

const sum = (values: number[]) => round4(values.reduce((s, v) => s + v, 0));
const mean = (values: number[]) =>
  values.length > 0 ? round4(sum(values) / values.length) : null;
const known = (values: (number | null | undefined)[]) =>
  values.filter((v): v is number => typeof v === "number");

export type UsageRow = {
  id: string;
  series: (number | null)[];
  total: number;
  average: number | null;
  change: number | null;
  emptyDays: number;
  discarded: number;
};

export function usageRows(
  usage: Map<string, ItemUsage>,
  itemIds: string[],
  days: string[]
): UsageRow[] {
  const earlier = previousDays(days);
  return itemIds.flatMap((id) => {
    const own = usage.get(id);
    if (!own) return [];
    const series = days.map((day) => own.used.get(day) ?? null);
    const discarded = sum(known(days.map((day) => own.discarded.get(day))));
    const average = mean(known(series));
    if (average === null && discarded === 0) return [];
    const before = mean(known(earlier.map((day) => own.used.get(day))));
    return [
      {
        id,
        series,
        total: sum(known(series)),
        average,
        change:
          average !== null && before
            ? Math.round((average / before - 1) * 100)
            : null,
        emptyDays: days.filter((day) => own.empty.has(day)).length,
        discarded,
      },
    ];
  });
}

export const weekdayAverages = (series: (number | null)[], days: string[]) =>
  Array.from({ length: 7 }, (_, weekday) =>
    mean(known(series.filter((_, i) => weekdayIndex(days[i]) === weekday)))
  );

export function cupEstimate(
  usage: Map<string, ItemUsage>,
  items: { id: string; name: string; unit: string }[],
  days: string[]
): number | null {
  const sleeves = items
    .filter(
      (i) => /^ly\s/i.test(i.name.trim()) && i.unit.toLowerCase() === "cây"
    )
    .map((i) => i.id);
  const rows = usageRows(usage, sleeves, days);
  return days.every((_, i) => rows.some((r) => r.series[i] !== null))
    ? Math.round(sum(rows.map((r) => r.total)) * CUPS_PER_SLEEVE)
    : null;
}

export type BranchUsage = {
  groups: { id: string; name: string }[];
  items: { id: string; group_id: string; name: string; unit: string }[];
  usage: Map<string, ItemUsage>;
};

export function compareUsage(
  branches: BranchUsage[],
  groupName: string,
  days: string[]
) {
  const rows = new Map<
    string,
    { name: string; unit: string; averages: (number | null)[] }
  >();
  branches.forEach((branch, i) => {
    const groupIds = new Set(
      branch.groups
        .filter((g) => normalizeVi(g.name) === normalizeVi(groupName))
        .map((g) => g.id)
    );
    const items = branch.items.filter((it) => groupIds.has(it.group_id));
    const summary = usageRows(
      branch.usage,
      items.map((it) => it.id),
      days
    );
    for (const { id, average } of summary) {
      if (average === null) continue;
      const item = items.find((it) => it.id === id)!;
      const key = `${normalizeVi(item.name)}|${item.unit.toLowerCase()}`;
      const row = rows.get(key) ?? {
        name: item.name,
        unit: item.unit,
        averages: branches.map(() => null),
      };
      row.averages[i] = average;
      rows.set(key, row);
    }
  });
  const peak = (row: { averages: (number | null)[] }) =>
    Math.max(...row.averages.map((v) => v ?? 0));
  return [...rows.values()].sort((a, b) => peak(b) - peak(a));
}
