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
