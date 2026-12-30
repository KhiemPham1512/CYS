import { describe, expect, it } from "vitest";
import {
  receiptsJustSaved,
  recentGroupReceipt,
  dueOrderDay,
  receiveDayOf,
  incomingByItem,
  businessDay,
  incomingBefore,
  isEditable,
  orderedOnDay,
  incomingByDay,
  pendingBlocks,
  receivedBlocks,
  projectedQty,
  draftGoneElsewhere,
  suggestedDrafts,
  placedDayLabels,
  receiveLock,
  type Order,
  type OrderLine,
} from "./orders";

const draft: Order = { id: "d", placed_at: null };
const placed1: Order = { id: "p1", placed_at: "2026-11-18T03:00:00Z" };
const placed2: Order = { id: "p2", placed_at: "2026-11-18T04:00:00Z" };

describe("isEditable", () => {
  it("chỉ đơn nháp sửa được", () => {
    expect(isEditable(draft)).toBe(true);
    expect(isEditable(placed1)).toBe(false);
  });
});

describe("incomingByItem", () => {
  const lines: OrderLine[] = [
    { id: "a", order_id: "d", item_id: "x", qty: 5 },
    { id: "b", order_id: "p1", item_id: "x", qty: 2.5 },
    { id: "c", order_id: "p2", item_id: "x", qty: 1 },
    { id: "d2", order_id: "p2", item_id: "y", qty: 4 },
  ];

  it("cộng các đơn đã đặt, bỏ đơn nháp", () => {
    const m = incomingByItem([draft, placed1, placed2], lines);
    expect(m.get("x")).toBe(3.5);
    expect(m.get("y")).toBe(4);
  });

  it("bỏ các dòng đã nhận (kể cả nhận thiếu): Hàng đang về hết hẳn", () => {
    const received = new Set(["l-p2-x"]);
    const withIds: OrderLine[] = [
      { id: "l-p1-x", order_id: "p1", item_id: "x", qty: 2.5 },
      { id: "l-p2-x", order_id: "p2", item_id: "x", qty: 1 },
    ];
    const m = incomingByItem([placed1, placed2], withIds, received);
    expect(m.get("x")).toBe(2.5);
  });

  it("món không có Hàng đang về thì không có khóa", () => {
    expect(incomingByItem([draft], lines).size).toBe(0);
  });
});

describe("projectedQty", () => {
  it("Tồn kho dự tính = thực tế + Hàng đang về, làm tròn", () => {
    expect(projectedQty(10, 3)).toBe(13);
    expect(projectedQty(0.1, 0.2)).toBe(0.3);
    expect(projectedQty(0, 0)).toBe(0);
  });
});

// Giờ VN = UTC+7: 02:00Z = 9h sáng, 13:00Z = 20h tối, 14:00Z = 21h tối.
describe("businessDay (Ngày của đơn)", () => {
  const countedTonight = ["2026-11-21T13:00:00Z"];

  it("đặt trước khi Kiểm kho trong ngày: đơn hôm nay", () => {
    expect(businessDay("2026-11-21T02:00:00Z", countedTonight)).toBe(
      "2026-11-21"
    );
  });
  it("đặt sau khi đã Kiểm kho hôm nay: đơn ngày mai", () => {
    expect(businessDay("2026-11-21T14:00:00Z", countedTonight)).toBe(
      "2026-11-22"
    );
  });
  it("Kiểm kho của hôm qua không đẩy đơn sáng nay sang mai", () => {
    expect(businessDay("2026-11-22T02:00:00Z", countedTonight)).toBe(
      "2026-11-22"
    );
  });
  it("qua tháng", () => {
    expect(businessDay("2026-11-30T14:00:00Z", ["2026-11-30T13:00:00Z"])).toBe(
      "2026-12-01"
    );
  });
  // 10:59Z = 17h59, 11:00Z = 18h00, 16:59Z = 23h59, 17:00Z = 0h hôm sau.
  it("hôm không Kiểm kho: đặt từ 18h vẫn là đơn ngày mai", () => {
    expect(businessDay("2026-11-21T10:59:00Z", [])).toBe("2026-11-21");
    expect(businessDay("2026-11-21T11:00:00Z", [])).toBe("2026-11-22");
    expect(businessDay("2026-11-21T14:30:00Z", [])).toBe("2026-11-22");
    expect(businessDay("2026-11-21T16:59:00Z", [])).toBe("2026-11-22");
  });
  it("qua 0h là ngày mới: đặt lúc 0h là đơn hôm đó", () => {
    expect(businessDay("2026-11-21T17:00:00Z", [])).toBe("2026-11-22");
    expect(businessDay("2026-11-21T17:00:00Z", countedTonight)).toBe(
      "2026-11-22"
    );
  });
  it("đã Kiểm kho rồi mà đặt sau 18h: vẫn chỉ là ngày mai (không cộng hai lần)", () => {
    expect(businessDay("2026-11-21T14:00:00Z", countedTonight)).toBe(
      "2026-11-22"
    );
  });
});

describe("đơn theo ngày: không cộng dồn đơn ngày mai vào hôm nay", () => {
  const counts = ["2026-11-21T13:00:00Z"];
  const o21: Order = { id: "o21", placed_at: "2026-11-21T02:00:00Z" };
  const o22: Order = { id: "o22", placed_at: "2026-11-21T14:00:00Z" }; // đặt gấp tối 21 sau Kiểm kho
  const nháp: Order = { id: "d", placed_at: null };
  const lines: OrderLine[] = [
    { id: "a", order_id: "o21", item_id: "x", qty: 6 },
    { id: "b", order_id: "o22", item_id: "x", qty: 3 },
    { id: "c", order_id: "o22", item_id: "y", qty: 2 },
    { id: "e", order_id: "d", item_id: "z", qty: 9 },
  ];
  const all = [o21, o22, nháp];

  it("ảnh Đặt hàng ngày 22 chỉ có đơn 22", () => {
    expect([...orderedOnDay(all, lines, "2026-11-22", counts)]).toEqual([
      ["x", 3],
      ["y", 2],
    ]);
  });
  it("ảnh Tồn kho ngày 22 chỉ tính đang về của đơn trước ngày 22", () => {
    expect([
      ...incomingBefore(all, lines, new Set(), "2026-11-22", counts),
    ]).toEqual([["x", 6]]);
  });
  it("đơn trước đã nhận hàng thì không còn đang về", () => {
    expect(
      incomingBefore(all, lines, new Set(["a"]), "2026-11-22", counts).size
    ).toBe(0);
  });
});

describe("pendingBlocks (Nhận hàng tách theo ngày của đơn)", () => {
  // 10:00 giờ VN (trước 18h, chưa Kiểm kho: đơn hôm đó) ngày 22 và ngày 23/11/2026
  const d22 = "2026-11-22T03:00:00Z";
  const d23 = "2026-11-23T03:00:00Z";
  const orders = [
    { id: "o22", group_id: "g1", placed_at: d22 },
    { id: "o23", group_id: "g1", placed_at: d23 },
    { id: "nhap", group_id: "g1", placed_at: null },
  ];
  const line = (
    id: string,
    order_id: string,
    item_id: string,
    qty: number
  ) => ({
    id,
    order_id,
    item_id,
    qty,
  });

  it("cùng món ở hai đơn khác ngày thì ra hai khối, không gộp", () => {
    const blocks = pendingBlocks(
      orders,
      [line("a", "o22", "i1", 2), line("b", "o23", "i1", 3)],
      new Set(),
      []
    );
    expect(blocks.map((b) => [b.day, b.groupId])).toEqual([
      ["2026-11-22", "g1"],
      ["2026-11-23", "g1"],
    ]);
    expect(blocks.map((b) => b.lines.map((l) => l.qty))).toEqual([[2], [3]]);
    expect(blocks[0].lines[0].key).not.toBe(blocks[1].lines[0].key);
  });

  it("hai đơn cùng ngày, cùng Nhóm, cùng món thì gộp, đơn cũ nhất trước", () => {
    const blocks = pendingBlocks(
      [
        { id: "x2", group_id: "g1", placed_at: "2026-11-22T03:30:00Z" },
        { id: "x1", group_id: "g1", placed_at: d22 },
      ],
      [line("b", "x2", "i1", 3), line("a", "x1", "i1", 2)],
      new Set(),
      []
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0].lines[0].qty).toBe(5);
    expect(blocks[0].lines[0].parts.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("bỏ dòng đã nhận và đơn nháp", () => {
    const blocks = pendingBlocks(
      orders,
      [
        line("a", "o22", "i1", 2),
        line("b", "o23", "i1", 3),
        line("c", "nhap", "i1", 9),
      ],
      new Set(["a"]),
      []
    );
    expect(blocks.map((b) => b.day)).toEqual(["2026-11-23"]);
  });

  it("đơn đặt sau Kiểm kho trong ngày là đơn ngày mai", () => {
    const blocks = pendingBlocks(
      orders,
      [line("a", "o22", "i1", 2)],
      new Set(),
      ["2026-11-22T02:00:00Z"] // Kiểm kho 9:00 giờ VN, trước khi đặt 10:00
    );
    expect(blocks[0].day).toBe("2026-11-23");
  });
});

describe("incomingByDay (Hàng đang về theo ngày của đơn)", () => {
  const orders = [
    { id: "o22", group_id: "g1", placed_at: "2026-11-22T03:00:00Z" },
    { id: "o23", group_id: "g2", placed_at: "2026-11-23T03:00:00Z" },
  ];
  const lines = [
    { id: "a", order_id: "o22", item_id: "i1", qty: 2 },
    { id: "b", order_id: "o23", item_id: "i1", qty: 3 },
    { id: "c", order_id: "o23", item_id: "i2", qty: 1 },
    { id: "d", order_id: "o22", item_id: "i2", qty: 4 },
  ];

  it("tách số lượng đang về của từng món theo ngày", () => {
    const m = incomingByDay(orders, lines, new Set(["d"]), []);
    expect([...m.keys()]).toEqual(["2026-11-22", "2026-11-23"]);
    expect(m.get("2026-11-22")?.get("i1")).toBe(2);
    expect(m.get("2026-11-23")?.get("i1")).toBe(3);
    expect(m.get("2026-11-22")?.has("i2")).toBe(false); // dòng d đã nhận
    expect(m.get("2026-11-23")?.get("i2")).toBe(1);
  });

  it("cộng các ngày lại bằng đúng incomingByItem", () => {
    const received = new Set(["d"]);
    const byDay = incomingByDay(orders, lines, received, []);
    const total = incomingByItem(orders, lines, received);
    for (const [item, qty] of total) {
      const sum = [...byDay.values()].reduce(
        (n, d) => n + (d.get(item) ?? 0),
        0
      );
      expect(sum).toBe(qty);
    }
  });
});

describe("receivedBlocks (Nhận hàng gần đây, để gỡ nhận nhầm)", () => {
  const orders = [
    { id: "o22", group_id: "g1", placed_at: "2026-11-22T03:00:00Z" },
    { id: "o23", group_id: "g1", placed_at: "2026-11-23T03:00:00Z" },
    { id: "o23b", group_id: "g2", placed_at: "2026-11-23T03:00:00Z" },
  ];
  const lines = [
    { id: "a", order_id: "o22", item_id: "i1", qty: 2 },
    { id: "b", order_id: "o23", item_id: "i1", qty: 3 },
    { id: "c", order_id: "o23", item_id: "i2", qty: 1 },
    { id: "d", order_id: "o23b", item_id: "i3", qty: 5 },
  ];
  const rec = (
    id: string,
    line: string,
    at: string,
    good: number,
    short = 0,
    damaged = 0,
    note: string | null = null
  ) => ({
    id,
    order_line_id: line,
    created_at: at,
    good_qty: good,
    short_qty: short,
    damaged_qty: damaged,
    note,
  });

  it("gom Lý do thiếu của từng món trong khối, bỏ lý do trống", () => {
    const blocks = receivedBlocks(
      orders,
      lines,
      [
        rec("r2", "b", "2026-11-25T10:00:00Z", 2, 1, 0, "NCC hết hàng"),
        rec("r3", "c", "2026-11-25T10:00:00Z", 1, 0, 0, "  "),
      ],
      []
    );
    expect(blocks[0].notes).toEqual([{ item_id: "i1", note: "NCC hết hàng" }]);
  });

  it("gom theo ngày của đơn rồi Nhóm, mới nhận trước", () => {
    const blocks = receivedBlocks(
      orders,
      lines,
      [
        rec("r1", "a", "2026-11-25T10:00:00Z", 2),
        rec("r2", "b", "2026-11-25T10:05:00Z", 3),
        rec("r3", "c", "2026-11-25T10:05:01Z", 1),
        rec("r4", "d", "2026-11-25T10:01:00Z", 5),
      ],
      []
    );
    expect(blocks.map((b) => [b.day, b.groupId, b.receiptIds.length])).toEqual([
      ["2026-11-23", "g1", 2],
      ["2026-11-23", "g2", 1],
      ["2026-11-22", "g1", 1],
    ]);
    expect(blocks[0].lines).toEqual([
      { item_id: "i1", qty: 3 },
      { item_id: "i2", qty: 1 },
    ]);
    expect(blocks[0].receivedAt).toBe("2026-11-25T10:05:01Z");
    expect(blocks[0].blocked).toBe(null);
  });

  it("lần nhận có hàng thiếu hoặc hư thì khối bị khóa (không gỡ được)", () => {
    const blocks = receivedBlocks(
      orders,
      lines,
      [
        rec("r1", "a", "2026-11-25T10:00:00Z", 1, 1),
        rec("r2", "b", "2026-11-25T10:00:00Z", 3),
      ],
      []
    );
    expect(blocks.find((b) => b.day === "2026-11-22")?.blocked).toBe("short");
    expect(blocks.find((b) => b.day === "2026-11-23")?.blocked).toBe(null);
  });

  it("đã Kiểm kho/Điều chỉnh món sau lần nhận thì khối bị khóa (checked)", () => {
    const blocks = receivedBlocks(
      orders,
      lines,
      [
        rec("r1", "a", "2026-11-25T10:00:00Z", 2), // i1, kiểm kho sau lần nhận
        rec("r2", "c", "2026-11-25T10:00:00Z", 1), // i2, chưa kiểm kho sau đó
      ],
      [],
      new Map([["i1", "2026-11-25T12:00:00Z"]])
    );
    expect(blocks.find((b) => b.day === "2026-11-22")?.blocked).toBe("checked");
    expect(blocks.find((b) => b.day === "2026-11-23")?.blocked).toBe(null);
  });

  it("bỏ lần nhận của dòng đơn không còn (đã xóa)", () => {
    expect(
      receivedBlocks(
        orders,
        lines,
        [rec("r1", "khong-co", "2026-11-25T10:00:00Z", 1)],
        []
      )
    ).toEqual([]);
  });
});

describe("draftGoneElsewhere", () => {
  const g1 = { id: "d1", group_id: "g1", placed_at: null };
  const g1Placed = { ...g1, placed_at: "2026-11-26T03:00:00Z" };
  const g2 = { id: "d2", group_id: "g2", placed_at: null };

  it("đơn nháp đang mở bị đặt ở máy khác", () => {
    expect(draftGoneElsewhere("d1", null, [g1Placed], "g1")).toBe(true);
  });
  it("đơn nháp đang mở bị xóa ở máy khác", () => {
    expect(draftGoneElsewhere("d1", null, [], "g1")).toBe(true);
  });
  it("máy khác đặt rồi tạo nháp mới cùng Nhóm", () => {
    const next = { id: "d3", group_id: "g1", placed_at: null };
    expect(draftGoneElsewhere("d1", next, [g1Placed, next], "g1")).toBe(true);
  });
  it("đổi sang Nhóm khác không tính", () => {
    expect(draftGoneElsewhere("d1", null, [g1, g2], "g2")).toBe(false);
    expect(draftGoneElsewhere("d1", g2, [g1, g2], "g2")).toBe(false);
  });
  it("chưa có nháp hoặc nháp vẫn còn thì không tính", () => {
    expect(draftGoneElsewhere(null, null, [], "g1")).toBe(false);
    expect(draftGoneElsewhere("d1", g1, [g1], "g1")).toBe(false);
  });
});

describe("receiveLock (nhận hàng theo thứ tự ngày)", () => {
  const pending = ["2026-11-26", "2026-11-27"];
  const placed = ["2026-11-26", "2026-11-27"];

  it("còn đơn ngày trước chưa nhận thì khóa đơn ngày sau", () => {
    expect(receiveLock("2026-11-27", pending, placed)).toBe("older");
  });

  it("đơn ngày cũ nhất nhận được khi đã đặt đơn ngày sau", () => {
    expect(receiveLock("2026-11-26", pending, placed)).toBe("ok");
  });

  it("nhận xong ngày 26 thì đơn 27 khóa cho đến khi đặt đơn 28", () => {
    expect(receiveLock("2026-11-27", ["2026-11-27"], placed)).toBe("noNext");
    expect(
      receiveLock("2026-11-27", ["2026-11-27"], [...placed, "2026-11-28"])
    ).toBe("ok");
  });

  it("đơn ngày sau đã nhận (không còn chờ) vẫn tính là đã đặt", () => {
    expect(
      receiveLock("2026-11-27", ["2026-11-27"], ["2026-11-27", "2026-11-29"])
    ).toBe("ok");
  });
});

describe("placedDayLabels (chữ ngày hiện cho người dùng = ngày bấm Đặt hàng)", () => {
  const o = (id: string, placed_at: string | null) => ({ id, placed_at });

  it("đặt tối 11/12 (đơn ngày 12/12) thì ghi 11/12, không phải ngày nhận", () => {
    const labels = placedDayLabels([o("a", "2026-12-11T14:00:00Z")], []);
    expect(labels.get("2026-12-12")).toBe("11/12");
  });
  it("đặt sáng trước Kiểm kho thì ghi đúng hôm đó; nháp bỏ qua", () => {
    const labels = placedDayLabels(
      [o("a", "2026-12-11T02:00:00Z"), o("b", null)],
      []
    );
    expect([...labels]).toEqual([["2026-12-11", "11/12"]]);
  });
  it("lấy lần bấm sớm nhất của ngày đó (tối hôm trước + sáng hôm sau)", () => {
    const labels = placedDayLabels(
      [o("a", "2026-12-12T02:00:00Z"), o("b", "2026-12-11T13:00:00Z")],
      []
    );
    expect(labels.get("2026-12-12")).toBe("11/12");
  });
  it("cùng một hôm đặt sáng rồi đặt tối: đơn tối thêm chữ tối để không trùng tab", () => {
    const labels = placedDayLabels(
      [o("a", "2026-12-11T02:00:00Z"), o("b", "2026-12-11T14:00:00Z")],
      []
    );
    expect(labels.get("2026-12-11")).toBe("11/12");
    expect(labels.get("2026-12-12")).toBe("11/12 tối");
  });
  it("đặt sau Kiểm kho (đơn ngày mai) vẫn ghi ngày bấm", () => {
    const labels = placedDayLabels(
      [o("a", "2026-12-11T09:00:00Z")],
      ["2026-12-11T08:00:00Z"]
    );
    expect([...labels]).toEqual([["2026-12-12", "11/12"]]);
  });
  it("ngày bấm theo giờ VN: 17:30Z là 0h30 ngày 12/12", () => {
    const labels = placedDayLabels([o("a", "2026-12-11T17:30:00Z")], []);
    expect([...labels]).toEqual([["2026-12-12", "12/12"]]);
  });
});

describe("recentGroupReceipt: Nhóm vừa nhận trong 12 giờ", () => {
  const block = (groupId: string, receivedAt: string) => ({
    key: `2026-12-07|${groupId}`,
    day: "2026-12-07",
    groupId,
    receivedAt,
    receiptIds: ["r1"],
    blocked: null,
    lines: [],
    notes: [],
  });
  const now = "2026-12-07T14:00:00Z";

  it("trả lần nhận của đúng Nhóm trong 12 giờ qua", () => {
    const recent = block("g1", "2026-12-07T12:06:00Z");
    expect(recentGroupReceipt([recent], "g1", now)).toBe(recent);
  });

  it("không cảnh báo Nhóm khác hoặc quá 12 giờ", () => {
    expect(
      recentGroupReceipt(
        [
          block("g2", "2026-12-07T12:06:00Z"),
          block("g1", "2026-12-07T01:00:00Z"),
        ],
        "g1",
        now
      )
    ).toBeNull();
  });
});

describe("dueOrderDay: đơn đáng lẽ đã về mà chưa bấm Nhận hàng", () => {
  const order = (id: string, placed: string) => ({
    id,
    group_id: "g1",
    placed_at: `${placed}:00+07:00`,
  });
  const line = (order_id: string, item_id = "a") => ({
    id: `l-${order_id}-${item_id}`,
    order_id,
    item_id,
    qty: 6,
  });
  const receipt = (order_id: string, at: string) => ({
    order_line_id: `l-${order_id}-a`,
    created_at: `${at}:00+07:00`,
  });
  const orders = [
    order("o26", "2026-12-26T21:00"),
    order("o27", "2026-12-27T21:30"),
    order("o28", "2026-12-28T21:30"),
  ];
  const lines = [line("o26"), line("o27"), line("o28"), line("o28", "b")];
  const first = receipt("o26", "2026-12-28T16:30");
  const due = (
    receipts: { order_line_id: string; created_at: string }[],
    now: string,
    extra: ReturnType<typeof order>[] = [],
    items = ["a"]
  ) =>
    dueOrderDay(
      new Set(items),
      [...orders, ...extra],
      [...lines, ...extra.map((o) => line(o.id))],
      receipts,
      [],
      `${now}:00+07:00`
    );

  it("vừa nhận đơn 27/12 hôm nay thì không hỏi đơn 28/12 mới đặt tối qua", () => {
    expect(
      due([first, receipt("o27", "2026-12-29T19:00")], "2026-12-29T20:40")
    ).toBeNull();
  });

  it("đơn 27/12 tới ngày về mà chưa nhận thì hỏi đúng đơn đó", () => {
    expect(due([first], "2026-12-29T20:40")).toBe("2026-12-28");
  });

  it("món đếm dư không có trong đơn tới ngày về thì không hỏi", () => {
    expect(due([first], "2026-12-29T20:40", [], ["b"])).toBeNull();
  });

  it("đã nhận chuyến hôm nay, đặt đơn mới rồi kiểm lại cũng không hỏi", () => {
    expect(
      due([first, receipt("o27", "2026-12-29T19:00")], "2026-12-29T22:00", [
        order("o29", "2026-12-29T21:30"),
      ])
    ).toBeNull();
  });

  it("đơn hôm nay mới nhận một phần thì vẫn hỏi phần còn lại", () => {
    const rest = [...lines, line("o27", "c")];
    expect(
      dueOrderDay(
        new Set(["c"]),
        orders,
        rest,
        [first, receipt("o27", "2026-12-29T19:00")],
        [],
        "2026-12-29T20:40:00+07:00"
      )
    ).toBe("2026-12-28");
  });
});

describe("receiveDayOf: nhận xong thì ở lại ngày vừa nhận", () => {
  it("ngày vừa nhận đã hết hàng vẫn được giữ, không tự nhảy sang ngày sau", () => {
    expect(receiveDayOf(["2026-12-08"], "2026-12-07", "2026-12-07")).toBe(
      "2026-12-07"
    );
  });

  it("chạm tab khác thì theo tab; ngày chưa nhận gì mà biến mất thì về ngày cũ nhất", () => {
    expect(receiveDayOf(["2026-12-08"], "2026-12-08", "2026-12-07")).toBe(
      "2026-12-08"
    );
    expect(receiveDayOf(["2026-12-08"], "2026-12-07", null)).toBe("2026-12-08");
  });
});

describe("suggestedDrafts: điền đề xuất vào Đơn nháp từng Nhóm", () => {
  const orders = [
    { id: "d1", group_id: "g1", placed_at: null },
    { id: "p2", group_id: "g2", placed_at: "2026-12-28T21:00:00+07:00" },
    { id: "d3", group_id: "g3", placed_at: null },
  ];
  const lines = [
    { id: "l1", order_id: "d1", item_id: "a", qty: 1 },
    { id: "l2", order_id: "p2", item_id: "x", qty: 9 },
    { id: "l3", order_id: "d3", item_id: "m", qty: 4 },
    { id: "l4", order_id: "d3", item_id: "n", qty: 2 },
  ];
  const rows = [
    { itemId: "a", groupId: "g1", qty: 6 },
    { itemId: "x", groupId: "g2", qty: 3 },
    { itemId: "m", groupId: "g3", qty: 4 },
  ];
  const typed = new Map([
    ["a", 2],
    ["b", 5],
  ]);
  const [open, fresh, other] = suggestedDrafts(rows, orders, lines, {
    groupId: "g1",
    wanted: typed,
  });

  it("Nhóm đang mở: giữ món người dùng tự gõ, đếm số bị thay", () => {
    expect(open.existing.order?.id).toBe("d1");
    expect(Object.fromEntries(open.wanted)).toEqual({ a: 6, b: 5 });
    expect(open.replaced).toBe(1);
    expect(typed.get("a")).toBe(2);
  });

  it("Nhóm chỉ có đơn đã đặt: lập nháp mới, không đụng đơn cũ", () => {
    expect(fresh.existing).toEqual({ order: null, lines: [] });
    expect(Object.fromEntries(fresh.wanted)).toEqual({ x: 3 });
    expect(fresh.replaced).toBe(0);
  });

  it("Nhóm khác: lấy số từ nháp đã lưu, trùng số thì không tính là thay", () => {
    expect(other.existing.order?.id).toBe("d3");
    expect(Object.fromEntries(other.wanted)).toEqual({ m: 4, n: 2 });
    expect(other.replaced).toBe(0);
  });
});

describe("receiptsJustSaved (lần nhận vừa lưu, dùng ngay khi chưa tải lại)", () => {
  const orders = [
    { id: "o1", group_id: "g1", placed_at: "2026-12-29T14:00:00Z" },
    { id: "o2", group_id: "g1", placed_at: "2026-12-30T03:00:00Z" },
  ];
  const lines = [
    { id: "l1", order_id: "o1", item_id: "i1", qty: 5 },
    { id: "l2", order_id: "o1", item_id: "i2", qty: 4 },
    { id: "l3", order_id: "o2", item_id: "i1", qty: 5 },
  ];
  const now = "2026-12-30T05:00:00Z";
  const saved = receiptsJustSaved(
    lines,
    [
      { lineId: "l1", received: 5, damaged: 0, note: null },
      { lineId: "l2", received: 3, damaged: 1, note: "Giao thiếu" },
    ],
    now
  );

  it("tính đủ, thiếu, hư như máy chủ ghi", () => {
    expect(saved).toEqual([
      {
        id: "l1",
        order_line_id: "l1",
        created_at: now,
        good_qty: 5,
        short_qty: 0,
        damaged_qty: 0,
        note: null,
      },
      {
        id: "l2",
        order_line_id: "l2",
        created_at: now,
        good_qty: 2,
        short_qty: 1,
        damaged_qty: 1,
        note: "Giao thiếu",
      },
    ]);
  });

  it("bấm nhận tiếp đơn khác cùng Nhóm: vẫn cảnh báo Nhóm vừa nhận", () => {
    const block = recentGroupReceipt(
      receivedBlocks(orders, lines, saved, []),
      "g1",
      now
    );
    expect(block?.receivedAt).toBe(now);
  });
});
