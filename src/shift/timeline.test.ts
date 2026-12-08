import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  countUnread,
  groupByDay,
  windowStart,
  type ShiftEvent,
} from "./timeline";
import type { MovementKind } from "../lib/database.types";

const A = "user-a";
const B = "user-b";

const mv = (
  id: string,
  kind: MovementKind,
  created_at: string,
  extra: { voids_id?: string; qty?: number; created_by?: string } = {}
) => ({
  id,
  kind,
  item_id: "item-1",
  qty: extra.qty ?? 2,
  voids_id: extra.voids_id ?? null,
  created_by: extra.created_by ?? A,
  created_at,
});

describe("buildTimeline", () => {
  it("gộp Ghi dùng, Đang dùng tự Hết và tin nhắn, xếp theo giờ tăng dần", () => {
    const events = buildTimeline({
      movements: [mv("u1", "use", "2026-12-08T03:00:00Z")],
      inUse: [
        {
          id: "iu1",
          item_id: "item-9",
          ended_at: "2026-12-08T02:00:00Z",
          ended_reason: "replaced",
        },
      ],
      messages: [
        {
          id: "m1",
          body: "Hết sữa",
          created_by: B,
          created_at: "2026-12-08T04:00:00Z",
        },
      ],
    });
    expect(events).toEqual<ShiftEvent[]>([
      {
        kind: "replaced",
        id: "iu1",
        at: "2026-12-08T02:00:00Z",
        itemId: "item-9",
      },
      {
        kind: "use",
        id: "u1",
        at: "2026-12-08T03:00:00Z",
        userId: A,
        itemId: "item-1",
        qty: 2,
      },
      {
        kind: "message",
        id: "m1",
        at: "2026-12-08T04:00:00Z",
        userId: B,
        body: "Hết sữa",
      },
    ]);
  });

  it("bỏ Ghi dùng đã hủy và dòng hủy; bỏ loại sổ khác (Kiểm kho, Nhận hàng)", () => {
    const events = buildTimeline({
      movements: [
        mv("u1", "use", "2026-12-08T03:00:00Z"),
        mv("v1", "void", "2026-12-08T03:05:00Z", { voids_id: "u1" }),
        mv("u2", "use", "2026-12-08T03:06:00Z", { qty: 1 }),
        mv("c1", "count", "2026-12-08T03:07:00Z"),
        mv("r1", "receive", "2026-12-08T03:08:00Z"),
      ],
      inUse: [],
      messages: [],
    });
    expect(events.map((e) => e.id)).toEqual(["u2"]);
  });

  it("chỉ lấy Đang dùng Hết do Hệ thống, không lấy Người dùng bấm Hết", () => {
    const events = buildTimeline({
      movements: [],
      inUse: [
        {
          id: "iu1",
          item_id: "x",
          ended_at: "2026-12-08T02:00:00Z",
          ended_reason: "manual",
        },
        { id: "iu2", item_id: "x", ended_at: null, ended_reason: "manual" },
      ],
      messages: [],
    });
    expect(events).toEqual([]);
  });

  it("cùng giờ thì giữ thứ tự ổn định theo id", () => {
    const at = "2026-12-08T03:00:00Z";
    const events = buildTimeline({
      movements: [mv("b", "use", at)],
      inUse: [],
      messages: [{ id: "a", body: "x", created_by: A, created_at: at }],
    });
    expect(events.map((e) => e.id)).toEqual(["a", "b"]);
  });
});

describe("groupByDay", () => {
  it("nhóm theo ngày giờ Việt Nam (UTC+7)", () => {
    const events = buildTimeline({
      movements: [
        mv("u1", "use", "2026-12-07T16:59:00Z"), // 23:59 ngày 07
        mv("u2", "use", "2026-12-07T17:00:00Z"), // 00:00 ngày 08
        mv("u3", "use", "2026-12-08T10:00:00Z"),
      ],
      inUse: [],
      messages: [],
    });
    expect(
      groupByDay(events).map((g) => [g.day, g.events.map((e) => e.id)])
    ).toEqual([
      ["2026-12-07", ["u1"]],
      ["2026-12-08", ["u2", "u3"]],
    ]);
  });
});

describe("windowStart", () => {
  it("3 ngày gần nhất = 00:00 giờ VN của hôm kia", () => {
    // 08/12 09:00 giờ VN
    expect(windowStart("2026-12-08T02:00:00Z", 3)).toBe(
      "2026-12-05T17:00:00.000Z"
    );
  });
  it("vừa qua nửa đêm giờ VN vẫn tính là ngày mới", () => {
    // 08/12 00:30 giờ VN
    expect(windowStart("2026-12-07T17:30:00Z", 1)).toBe(
      "2026-12-07T17:00:00.000Z"
    );
  });
});

describe("countUnread", () => {
  const events = buildTimeline({
    movements: [mv("u1", "use", "2026-12-08T03:00:00Z", { created_by: B })],
    inUse: [
      {
        id: "iu1",
        item_id: "x",
        ended_at: "2026-12-08T03:30:00Z",
        ended_reason: "replaced",
      },
    ],
    messages: [
      {
        id: "m1",
        body: "x",
        created_by: A,
        created_at: "2026-12-08T04:00:00Z",
      },
      {
        id: "m2",
        body: "y",
        created_by: B,
        created_at: "2026-12-08T05:00:00Z",
      },
    ],
  });

  it("đếm việc của người khác và Hệ thống sau mốc đã xem, không đếm của mình", () => {
    expect(countUnread(events, "2026-12-08T03:10:00Z", A)).toBe(2);
  });
  it("chưa có mốc đã xem thì mọi việc của người khác là chưa đọc", () => {
    expect(countUnread(events, null, A)).toBe(3);
  });
});
