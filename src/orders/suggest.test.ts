import { describe, expect, it } from "vitest";
import type { Movement } from "../stock/ledger";
import { itemUsage, periodDays } from "../stock/usage";
import {
  leadDays,
  learn,
  orderStep,
  planQty,
  replay,
  safetyStock,
  type Plan,
  type ReplayData,
} from "./suggest";

const plan = (extra: Partial<Plan> = {}): Plan => ({
  batches: [],
  arrivals: [],
  days: ["2026-12-02", "2026-12-03", "2026-12-04"],
  demand: () => 2,
  safety: 0,
  fresh: null,
  arrival: "2026-12-04",
  careful: 1.6,
  step: 1,
  ...extra,
});

describe("planQty", () => {
  it("đặt đủ mức dùng cộng dự phòng trừ tồn và hàng đang về", () => {
    expect(
      planQty(
        plan({
          batches: [{ qty: 3, last: null }],
          arrivals: [{ day: "2026-12-02", qty: 1, last: null }],
          safety: 1,
        })
      ).qty
    ).toBe(3);
  });

  it("phần hết hạn trước khi dùng kịp thì đặt bù", () => {
    const result = planQty(plan({ batches: [{ qty: 6, last: "2026-12-02" }] }));
    expect(result).toMatchObject({ have: 6, wasted: 4, qty: 4 });
  });

  it("dùng Lô cũ trước", () => {
    expect(
      planQty(
        plan({
          batches: [
            { qty: 4, last: null },
            { qty: 2, last: "2026-12-02" },
          ],
        })
      ).wasted
    ).toBe(0);
  });

  it("đủ hàng thì không đặt, thiếu chút xíu cũng không", () => {
    expect(planQty(plan({ batches: [{ qty: 9, last: null }] })).qty).toBe(0);
    expect(planQty(plan({ batches: [{ qty: 5.9, last: null }] })).qty).toBe(0);
  });

  it("làm tròn lên theo bước đặt", () => {
    expect(planQty(plan({ step: 12 })).qty).toBe(12);
  });

  it("chặn theo hạn của hàng mới", () => {
    const result = planQty(
      plan({ demand: () => 0.45, careful: 0.36, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 1, consider: false });
  });

  it("một đơn vị cũng khó dùng kịp thì để người đặt cân nhắc", () => {
    const result = planQty(
      plan({ demand: () => 0.2, careful: 0.16, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 0, consider: true });
  });
});

describe("safetyStock", () => {
  it("món có bán luôn chừa ít nhất 1 đơn vị, món không bán thì không", () => {
    expect(safetyStock(0.4, 0.1, 3)).toBe(1);
    expect(safetyStock(5, 2, 4)).toBe(4);
    expect(safetyStock(0, 0, 3)).toBe(0);
  });
});

describe("orderStep", () => {
  it("theo thùng khi quán hay đặt nguyên thùng", () => {
    expect(orderStep([12, 24, 12, 12, 36], 12)).toBe(12);
    expect(orderStep([12, 2, 3, 12, 1], 12)).toBe(1);
    expect(orderStep([12, 12], 12)).toBe(1);
    expect(orderStep([2, 3, 2, 3, 2], null)).toBe(1);
  });
});

describe("leadDays", () => {
  it("lấy số ngày ở giữa từ lúc đặt tới lúc nhận, mặc định 2", () => {
    const orders = [{ id: "o", placed_at: "2026-12-01T21:00:00+07:00" }];
    const lines = [{ id: "l", order_id: "o", item_id: "a", qty: 1 }];
    expect(leadDays(orders, lines, [])).toBe(2);
    expect(
      leadDays(orders, lines, [
        { order_line_id: "l", created_at: "2026-12-02T15:00:00+07:00" },
      ])
    ).toBe(1);
  });
});

let seq = 0;
function mv(
  item_id: string,
  kind: Movement["kind"],
  qty: number,
  at: string,
  extra: Partial<Movement> = {}
): Movement {
  seq += 1;
  return {
    seq,
    id: `m${seq}`,
    item_id,
    kind,
    qty,
    qty_text: null,
    mfg_date: null,
    expected_qty: null,
    batch_id: null,
    created_at: `${at}:00+07:00`,
    entered_on: null,
    from_mfg_date: null,
    voids_id: null,
    created_by: "u",
    note: null,
    ...extra,
  };
}

const DAYS = periodDays("2026-12-30", 30);

function steady(item: string, perDay: number): Movement[] {
  return [
    mv(item, "receive", 200, "2026-11-30T15:00"),
    ...DAYS.map((day, i) =>
      mv(item, "count", 200 - perDay * (i + 1), `${day}T21:00`)
    ),
  ];
}

describe("learn", () => {
  it("mức dùng là trung bình 14 ngày, bán đều thì không cần dự phòng", () => {
    const usage = new Map([["a", itemUsage(steady("a", 3))]]);
    const model = learn(usage, ["a"], "a", "2026-12-30")!;
    expect(model.rate).toBe(3);
    expect(model.demand("2026-12-31")).toBe(3);
    expect(model.spread).toBe(0);
  });

  it("ngày hết hàng không kéo mức dùng xuống", () => {
    const usage = itemUsage(steady("a", 3));
    usage.used.set("2026-12-30", 0);
    usage.empty.add("2026-12-30");
    expect(learn(new Map([["a", usage]]), ["a"], "a", "2026-12-30")!.rate).toBe(
      3
    );
  });

  it("chưa đủ 7 ngày số liệu thì chưa đề xuất", () => {
    const usage = itemUsage(steady("a", 3).slice(0, 6));
    expect(learn(new Map([["a", usage]]), ["a"], "a", "2026-12-05")).toBeNull();
  });
});

const item = (id: string, group_id: string) => ({
  id,
  group_id,
  name: id,
  unit: "Bao",
  is_hidden: false,
  case_size: null,
  track_mfg_date: false,
  shelf_life: null,
  shelf_life_unit: "month" as const,
  shelf_life_from_receipt_days: null,
});

function data(extra: Movement[] = []): ReplayData {
  return {
    groups: [
      { id: "g", name: "Trà" },
      { id: "p", name: "Đóng gói" },
    ],
    items: [item("a", "g"), item("b", "p")],
    movements: [...steady("a", 3), ...steady("b", 3), ...extra],
    orders: [
      { id: "o", group_id: "g", placed_at: "2026-12-29T21:30:00+07:00" },
      { id: "q", group_id: "p", placed_at: "2026-12-29T21:30:00+07:00" },
    ],
    lines: [
      { id: "l", order_id: "o", item_id: "a", qty: 7 },
      { id: "n", order_id: "q", item_id: "b", qty: 7 },
    ],
    receipts: [],
  };
}

describe("replay", () => {
  it("đề xuất từng lần đặt cạnh số quán đặt, bỏ nhóm Đóng gói", () => {
    const { moments } = replay(data());
    expect(moments).toHaveLength(1);
    expect(moments[0]).toMatchObject({ day: "2026-12-29", groupId: "g" });
    expect(moments[0].rows).toEqual([
      expect.objectContaining({ itemId: "a", actual: 7, rate: 3, have: 113 }),
    ]);
  });

  it("chỉ dùng số trước giờ đặt", () => {
    const later = mv("a", "receive", 500, "2026-12-29T22:00");
    expect(replay(data([later])).moments[0].rows[0].have).toBe(113);
  });

  it("chấm điểm: đặt theo đề xuất thì hết hàng, bỏ, tồn ra sao", () => {
    const { score } = replay(data());
    expect(score.actual).toMatchObject({ stockouts: 0, wasted: 0 });
    expect(score.suggested).toMatchObject({ stockouts: 0, wasted: 0 });
    expect(score.items).toBe(1);
    expect(score.days).toBe(14);
  });

  it("hàng về trong ngày dùng được ngay hôm đó, như số đếm cuối ngày của quán", () => {
    const daily: ReplayData = {
      ...data(),
      movements: DAYS.flatMap((day) => [
        mv("a", "receive", 3, `${day}T15:00`),
        mv("a", "count", 1, `${day}T21:00`),
      ]),
      orders: DAYS.map((day) => ({
        id: day,
        group_id: "g",
        placed_at: `${day}T21:30:00+07:00`,
      })),
      lines: DAYS.map((day) => ({
        id: `l${day}`,
        order_id: day,
        item_id: "a",
        qty: 3,
      })),
      receipts: DAYS.slice(1).map((day, i) => ({
        order_line_id: `l${DAYS[i]}`,
        created_at: `${day}T15:00:00+07:00`,
      })),
    };
    expect(replay(daily).score.suggested.stockouts).toBe(0);
  });
});
