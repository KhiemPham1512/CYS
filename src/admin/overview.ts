import type { Tables } from "../lib/database.types";
import { daysLeft, expiryTabs } from "../stock/expiry";
import { expiryRows, type ExpiryRow } from "../stock/expiryRows";
import type { InUseRow } from "../stock/inUseApi";
import { localDate, stockByItem, type Movement } from "../stock/ledger";
import { round4 } from "../stock/qty";

export const LATE_DAYS = 3;
export const UPCOMING_DAYS = 7;

export type SupplierRow = {
  id: string;
  item_id: string;
  kind: "short" | "damaged" | "settled";
  qty: number;
  receipt_id: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
};

export type Waiting = {
  id: string;
  itemId: string;
  kind: "short" | "damaged";
  qty: number;
  total: number;
  reason: string | null;
  createdAt: string;
  createdBy: string;
  days: number;
  settled: { at: string; by: string; qty: number }[];
};

export function waitingEntries(
  rows: SupplierRow[],
  receiptNotes: Map<string, string | null>,
  today: string
): Waiting[] {
  const sorted = [...rows].sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
  );
  const entries: Waiting[] = [];
  const open = new Map<string, Waiting[]>();
  for (const r of sorted) {
    const queue = open.get(r.item_id) ?? [];
    open.set(r.item_id, queue);
    if (r.kind !== "settled") {
      const note =
        r.note ?? (r.receipt_id ? receiptNotes.get(r.receipt_id) : null);
      const entry: Waiting = {
        id: r.id,
        itemId: r.item_id,
        kind: r.kind,
        qty: r.qty,
        total: r.qty,
        reason: note?.trim() || null,
        createdAt: r.created_at,
        createdBy: r.created_by,
        days: daysLeft(today, localDate(r.created_at)),
        settled: [],
      };
      entries.push(entry);
      queue.push(entry);
      continue;
    }
    let rest = r.qty;
    while (rest > 0 && queue.length > 0) {
      const head = queue[0];
      const taken = Math.min(rest, head.qty);
      head.qty = round4(head.qty - taken);
      head.settled.push({ at: r.created_at, by: r.created_by, qty: taken });
      rest = round4(rest - taken);
      if (head.qty <= 0) queue.shift();
    }
  }
  return entries.filter((e) => e.qty > 0);
}

export type BranchStock = {
  items: Tables<"items">[];
  movements: Movement[];
  inUse: InUseRow[];
  owed: SupplierRow[];
  receiptNotes: Map<string, string | null>;
};

export type BranchOverview = {
  waiting: Waiting[];
  late: number;
  expired: ExpiryRow[];
  soon: ExpiryRow[];
  upcoming: number[];
};

export function branchOverview(
  data: BranchStock,
  today: string
): BranchOverview {
  const { lots, open } = expiryRows(
    data.items,
    stockByItem(data.movements),
    data.inUse
  );
  const { expired, soon } = expiryTabs(lots, open, today);
  const upcoming = Array<number>(UPCOMING_DAYS).fill(0);
  for (const row of [...lots, ...open]) {
    const left = row.until === null ? -1 : daysLeft(row.until, today);
    if (left >= 0 && left < UPCOMING_DAYS) upcoming[left] += 1;
  }
  const waiting = waitingEntries(data.owed, data.receiptNotes, today);
  return {
    waiting,
    late: waiting.filter((e) => e.days > LATE_DAYS).length,
    expired,
    soon,
    upcoming,
  };
}

type Urgency = {
  name: string;
  expired: unknown[];
  late: number;
  soon: unknown[];
  waiting: unknown[];
};

export function sortByUrgency<T extends Urgency>(branches: T[]): T[] {
  return [...branches].sort(
    (a, b) =>
      b.expired.length - a.expired.length ||
      b.late - a.late ||
      b.soon.length - a.soon.length ||
      b.waiting.length - a.waiting.length ||
      a.name.localeCompare(b.name, "vi")
  );
}

type Listed = { id: string };

export function waitingList<
  B extends Listed & {
    waiting: { kind: Waiting["kind"]; days: number }[];
  },
>(
  branches: B[],
  filter: {
    branchId?: string | null;
    kind?: Waiting["kind"] | null;
    late?: boolean;
  }
): { branch: B; entry: B["waiting"][number] }[] {
  return branches
    .filter((b) => !filter.branchId || b.id === filter.branchId)
    .flatMap((branch) => branch.waiting.map((entry) => ({ branch, entry })))
    .filter(
      ({ entry }) =>
        (!filter.kind || entry.kind === filter.kind) &&
        (!filter.late || entry.days > LATE_DAYS)
    )
    .sort((a, b) => b.entry.days - a.entry.days);
}

export function expiryList<
  R extends { until: string | null },
  B extends Listed & { expired: R[]; soon: R[] },
>(
  branches: B[],
  tone: "expired" | "soon",
  branchId: string | null
): { branch: B; row: B["expired"][number] }[] {
  return branches
    .filter((b) => !branchId || b.id === branchId)
    .flatMap((branch) => branch[tone].map((row) => ({ branch, row })))
    .sort((a, b) => (a.row.until ?? "").localeCompare(b.row.until ?? ""));
}

export type Loaded<T> =
  | { status: "ok"; data: T; stale: boolean }
  | { status: "loading" }
  | { status: "error" };

export function afterLoad<T>(
  prev: Loaded<T> | undefined,
  data: T | null
): Loaded<T> {
  if (data !== null) return { status: "ok", data, stale: false };
  return prev?.status === "ok" ? { ...prev, stale: true } : { status: "error" };
}

export function pagePhase<T>(
  ids: string[],
  loaded: Record<string, Loaded<T>>
): "loading" | "failed" | "ready" {
  if (ids.some((id) => !loaded[id])) return "loading";
  return ids.length > 0 && ids.every((id) => loaded[id].status !== "ok")
    ? "failed"
    : "ready";
}
