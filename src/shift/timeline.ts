import type { Tables } from "../lib/database.types";
import { localDate, VN_OFFSET_MS } from "../stock/ledger";

// Bàn giao ca: dòng thời gian của Chi nhánh gộp từ bảng sẵn có (không lưu sự kiện riêng).
export type ShiftEvent =
  | {
      kind: "use";
      id: string;
      at: string;
      userId: string;
      itemId: string;
      qty: number;
    }
  | { kind: "replaced"; id: string; at: string; itemId: string } // Hệ thống: khui đơn vị mới nên đơn vị cũ Hết
  | { kind: "message"; id: string; at: string; userId: string; body: string };

type MovementRow = Pick<
  Tables<"stock_movements">,
  "id" | "kind" | "item_id" | "qty" | "voids_id" | "created_by" | "created_at"
>;
type InUseRow = Pick<
  Tables<"in_use">,
  "id" | "item_id" | "ended_at" | "ended_reason"
>;
type MessageRow = Pick<
  Tables<"shift_messages">,
  "id" | "body" | "created_by" | "created_at"
>;

export function buildTimeline(input: {
  movements: MovementRow[];
  inUse: InUseRow[];
  messages: MessageRow[];
}): ShiftEvent[] {
  // Ghi dùng đã hủy coi như chưa từng có (sửa = hủy + ghi mới, dòng mới vẫn hiện).
  const voided = new Set(
    input.movements.flatMap((m) =>
      m.kind === "void" && m.voids_id ? [m.voids_id] : []
    )
  );
  const events: ShiftEvent[] = [
    ...input.movements
      .filter((m) => m.kind === "use" && !voided.has(m.id))
      .map((m): ShiftEvent => ({
        kind: "use",
        id: m.id,
        at: m.created_at,
        userId: m.created_by,
        itemId: m.item_id,
        qty: Number(m.qty),
      })),
    ...input.inUse.flatMap((u): ShiftEvent[] =>
      u.ended_reason === "replaced" && u.ended_at
        ? [{ kind: "replaced", id: u.id, at: u.ended_at, itemId: u.item_id }]
        : []
    ),
    ...input.messages.map((m): ShiftEvent => ({
      kind: "message",
      id: m.id,
      at: m.created_at,
      userId: m.created_by,
      body: m.body,
    })),
  ];
  return events.sort(
    (a, b) =>
      Date.parse(a.at) - Date.parse(b.at) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

// Nhóm theo ngày giờ Việt Nam, giữ thứ tự của danh sách đã xếp.
export function groupByDay(
  events: ShiftEvent[]
): { day: string; events: ShiftEvent[] }[] {
  const groups: { day: string; events: ShiftEvent[] }[] = [];
  for (const e of events) {
    const day = localDate(e.at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.events.push(e);
    else groups.push({ day, events: [e] });
  }
  return groups;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Mốc bắt đầu tải: 00:00 giờ Việt Nam của `days` ngày gần nhất (tính cả hôm nay), ISO UTC.
export function windowStart(nowIso: string, days: number): string {
  const vn = Date.parse(nowIso) + VN_OFFSET_MS;
  const vnDay = vn - (vn % DAY_MS);
  return new Date(vnDay - (days - 1) * DAY_MS - VN_OFFSET_MS).toISOString();
}

// Chưa đọc: việc của người khác (hoặc Hệ thống) sau mốc "đã xem" của mình.
export function countUnread(
  events: ShiftEvent[],
  lastSeen: string | null,
  me: string
): number {
  const seen = lastSeen ? Date.parse(lastSeen) : -Infinity;
  return events.filter(
    (e) => Date.parse(e.at) > seen && (e.kind === "replaced" || e.userId !== me)
  ).length;
}

// Nhãn mốc ngày trong khung Bàn giao ca; ngày dạng yyyy-mm-dd (giờ VN).
export function dayLabel(day: string, today: string): string {
  const diff = (Date.parse(today) - Date.parse(day)) / DAY_MS;
  if (diff === 0) return "Hôm nay";
  if (diff === 1) return "Hôm qua";
  const [y, m, d] = day.split("-");
  return day.slice(0, 4) === today.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y}`;
}

const RUN_GAP_MS = 10 * 60 * 1000;
const SYSTEM_GAP_MS = 5 * 60 * 1000;

// Dòng hiển thị trong khung: việc của người, hoặc một nhãn Hệ thống gộp nhiều đơn vị tự Hết.
export type SystemRun = {
  kind: "system";
  id: string;
  at: string;
  itemIds: string[];
};
export type ChatRow = Exclude<ShiftEvent, { kind: "replaced" }> | SystemRun;

// Kiểm kho có thể khui mới hàng chục món cùng lúc: gộp dòng Hệ thống liền nhau trong 5 phút (tính từ dòng đầu).
export function chatRows(events: ShiftEvent[]): ChatRow[] {
  const rows: ChatRow[] = [];
  for (const e of events) {
    if (e.kind !== "replaced") {
      rows.push(e);
      continue;
    }
    const last = rows[rows.length - 1];
    if (
      last?.kind === "system" &&
      Date.parse(e.at) - Date.parse(last.at) <= SYSTEM_GAP_MS
    )
      last.itemIds.push(e.itemId);
    else rows.push({ kind: "system", id: e.id, at: e.at, itemIds: [e.itemId] });
  }
  return rows;
}

// Như Messenger: việc liền nhau của cùng một người (cách ≤ 10 phút) chỉ hiện tên/ảnh một lần.
export function startsRun(
  prev: ChatRow | ShiftEvent | undefined,
  e: ChatRow | ShiftEvent
): boolean {
  if (e.kind === "replaced" || e.kind === "system") return false;
  return (
    !prev ||
    prev.kind === "replaced" ||
    prev.kind === "system" ||
    prev.userId !== e.userId ||
    Date.parse(e.at) - Date.parse(prev.at) > RUN_GAP_MS
  );
}

// Chữ của nhãn Hệ thống: "Sữa: đơn vị cũ tự Hết…" hoặc khi gộp nhiều "5 đơn vị cũ tự Hết…: Sữa, Kem ×3".
export function systemText(
  itemIds: string[],
  itemName: (id: string) => string
): string {
  const reason = "tự Hết vì đã khui đơn vị mới";
  if (itemIds.length === 1)
    return `${itemName(itemIds[0])}: đơn vị cũ ${reason}`;
  const counts = new Map<string, number>();
  for (const id of itemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const list = [...counts]
    .map(([id, n]) => (n > 1 ? `${itemName(id)} ×${n}` : itemName(id)))
    .join(", ");
  return `${itemIds.length} đơn vị cũ ${reason}: ${list}`;
}
