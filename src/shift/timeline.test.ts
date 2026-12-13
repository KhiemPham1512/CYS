import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  chatRows,
  countUnread,
  dayLabel,
  groupByDay,
  startsRun,
  systemText,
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

  it("tin có ảnh mang đường dẫn ảnh, chữ có thể rỗng", () => {
    const events = buildTimeline({
      movements: [],
      inUse: [],
      messages: [
        {
          id: "m1",
          body: "",
          image_path: "br/1.gif",
          created_by: A,
          created_at: "2026-12-08T04:00:00Z",
        },
      ],
    });
    expect(events).toEqual<ShiftEvent[]>([
      {
        kind: "message",
        id: "m1",
        at: "2026-12-08T04:00:00Z",
        userId: A,
        body: "",
        image: "br/1.gif",
      },
    ]);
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

describe("dayLabel", () => {
  it("hôm nay, hôm qua, còn lại ngày/tháng", () => {
    expect(dayLabel("2026-12-08", "2026-12-08")).toBe("Hôm nay");
    expect(dayLabel("2026-12-07", "2026-12-08")).toBe("Hôm qua");
    expect(dayLabel("2026-11-30", "2026-12-01")).toBe("Hôm qua");
    expect(dayLabel("2026-12-05", "2026-12-08")).toBe("05/12");
    expect(dayLabel("2025-12-31", "2026-12-08")).toBe("31/12/2025");
  });
});

describe("startsRun", () => {
  const msg = (id: string, userId: string, at: string): ShiftEvent => ({
    kind: "message",
    id,
    at,
    userId,
    body: "x",
  });
  const sys: ShiftEvent = {
    kind: "replaced",
    id: "s",
    at: "2026-12-08T03:01:00Z",
    itemId: "x",
  };

  it("hiện tên/ảnh ở việc đầu, khi đổi người, sau nhãn Hệ thống hoặc cách hơn 10 phút", () => {
    const a1 = msg("1", A, "2026-12-08T03:00:00Z");
    expect(startsRun(undefined, a1)).toBe(true);
    expect(startsRun(a1, msg("2", A, "2026-12-08T03:10:00Z"))).toBe(false);
    expect(startsRun(a1, msg("3", A, "2026-12-08T03:10:01Z"))).toBe(true);
    expect(startsRun(a1, msg("4", B, "2026-12-08T03:01:00Z"))).toBe(true);
    expect(startsRun(sys, msg("5", A, "2026-12-08T03:02:00Z"))).toBe(true);
  });
  it("nhãn Hệ thống không có tên/ảnh", () => {
    expect(startsRun(undefined, sys)).toBe(false);
  });
});

describe("chatRows", () => {
  const rep = (id: string, at: string, itemId = "x"): ShiftEvent => ({
    kind: "replaced",
    id,
    at,
    itemId,
  });
  const msg: ShiftEvent = {
    kind: "message",
    id: "m",
    at: "2026-12-08T03:03:00Z",
    userId: A,
    body: "x",
  };

  it("gộp các dòng Hệ thống liền nhau trong 5 phút thành một nhãn", () => {
    const rows = chatRows([
      rep("r1", "2026-12-08T03:00:00Z", "i1"),
      rep("r2", "2026-12-08T03:00:00Z", "i2"),
      rep("r3", "2026-12-08T03:05:00Z", "i1"),
      rep("r4", "2026-12-08T03:05:01Z", "i3"),
    ]);
    expect(rows).toEqual([
      {
        kind: "system",
        id: "r1",
        at: "2026-12-08T03:00:00Z",
        itemIds: ["i1", "i2", "i1"],
      },
      {
        kind: "system",
        id: "r4",
        at: "2026-12-08T03:05:01Z",
        itemIds: ["i3"],
      },
    ]);
  });
  it("việc của người xen giữa thì tách nhãn Hệ thống", () => {
    const rows = chatRows([
      rep("r1", "2026-12-08T03:00:00Z"),
      msg,
      rep("r2", "2026-12-08T03:04:00Z"),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["r1", "m", "r2"]);
  });
  it("nhãn Hệ thống không có tên/ảnh; việc sau nó hiện lại tên/ảnh", () => {
    const [sys] = chatRows([rep("r1", "2026-12-08T03:00:00Z")]);
    expect(startsRun(undefined, sys)).toBe(false);
    expect(startsRun(sys, msg)).toBe(true);
  });
});

describe("systemText", () => {
  const name = (id: string) => ({ a: "Sữa", b: "Kem" })[id] ?? "?";
  it("một đơn vị: lý do + tên món", () => {
    expect(systemText(["a"], name)).toBe("Tự Hết vì khui mới: Sữa");
  });
  it("nhiều đơn vị: danh sách món, món lặp ghi ×n theo thứ tự xuất hiện", () => {
    expect(systemText(["b", "a", "b"], name)).toBe(
      "Tự Hết vì khui mới: Kem ×2, Sữa"
    );
  });
});

describe("chatRows: gom Ghi dùng", () => {
  const use = (
    id: string,
    at: string,
    itemId: string,
    qty: number,
    userId = A
  ): ShiftEvent => ({ kind: "use", id, at, userId, itemId, qty });

  it("Ghi dùng liền nhau của một người thành một thẻ, cùng món cộng dồn theo thứ tự xuất hiện", () => {
    const rows = chatRows([
      use("u1", "2026-12-08T03:00:00Z", "tra", 1),
      use("u2", "2026-12-08T03:02:00Z", "sua", 2),
      use("u3", "2026-12-08T03:09:00Z", "tra", 0.1),
      use("u4", "2026-12-08T03:18:00Z", "tra", 0.2), // cách lần trước ≤ 10 phút
    ]);
    expect(rows).toEqual([
      {
        kind: "uses",
        id: "u1",
        at: "2026-12-08T03:00:00Z",
        lastAt: "2026-12-08T03:18:00Z",
        userId: A,
        lines: [
          { itemId: "tra", qty: 1.3 },
          { itemId: "sua", qty: 2 },
        ],
      },
    ]);
  });
  it("đổi người, cách hơn 10 phút hoặc có tin nhắn xen giữa thì tách thẻ", () => {
    const msg: ShiftEvent = {
      kind: "message",
      id: "m",
      at: "2026-12-08T03:01:00Z",
      userId: A,
      body: "x",
    };
    const rows = chatRows([
      use("u1", "2026-12-08T03:00:00Z", "tra", 1),
      msg,
      use("u2", "2026-12-08T03:02:00Z", "tra", 1),
      use("u3", "2026-12-08T03:03:00Z", "tra", 1, B),
      use("u4", "2026-12-08T03:14:00Z", "tra", 1, B),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["u1", "m", "u2", "u3", "u4"]);
  });
  it("tên/ảnh: thẻ sau cùng người trong 10 phút (tính từ việc cuối của thẻ trước) không hiện lại", () => {
    const [batch] = chatRows([
      use("u1", "2026-12-08T03:00:00Z", "tra", 1),
      use("u2", "2026-12-08T03:09:00Z", "tra", 1),
    ]);
    const msg: ShiftEvent = {
      kind: "message",
      id: "m",
      at: "2026-12-08T03:15:00Z",
      userId: A,
      body: "x",
    };
    expect(startsRun(batch, msg)).toBe(false);
  });
});
