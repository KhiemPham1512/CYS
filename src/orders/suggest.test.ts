import { describe, expect, it } from "vitest";
import type { Movement } from "../stock/ledger";
import { itemUsage, periodDays } from "../stock/usage";
import {
  calmSpike,
  forecast,
  habit,
  leadDays,
  nextOrderDay,
  realDemand,
  reviewDays,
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
  cautious: 1.6,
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
    expect(result).toMatchObject({ have: 6, wasted: 4, qty: 2 });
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
      plan({ demand: () => 0.45, cautious: 0.36, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 1, consider: false, capped: false });
  });

  it("một đơn vị cũng khó dùng kịp thì để người đặt cân nhắc", () => {
    const result = planQty(
      plan({ demand: () => 1, cautious: 0.2, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 0, consider: true });
  });

  it("không đặt bù lượng đã lỡ trước khi hàng này về", () => {
    expect(planQty(plan()).qty).toBe(2);
  });

  it("ngày hạn cuối vẫn là ngày dùng được", () => {
    const result = planQty(
      plan({ demand: () => 1, cautious: 1, fresh: "2026-12-04" })
    );
    expect(result).toMatchObject({ qty: 1, consider: false });
  });

  it("món có mức tối đa mỗi lần đặt thì cắt theo nguyên thùng", () => {
    const big = { demand: () => 40, step: 12 };
    expect(planQty(plan({ ...big, most: 24 }))).toMatchObject({
      qty: 24,
      limited: true,
    });
    expect(planQty(plan({ ...big, most: 30 })).qty).toBe(24);
    expect(planQty(plan({ ...big, most: 0 })).qty).toBe(0);
    expect(planQty(plan({ most: 5 }))).toMatchObject({
      qty: 2,
      limited: false,
    });
  });

  it("trần hạn dùng cắt bớt và báo là đã cắt", () => {
    const result = planQty(
      plan({ demand: () => 4, cautious: 0.5, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 2, capped: true });
  });

  it("một thùng dùng không kịp hạn thì không đặt lẻ thùng", () => {
    const result = planQty(
      plan({ step: 12, cautious: 2, fresh: "2026-12-07" })
    );
    expect(result).toMatchObject({ qty: 0, consider: true });
  });

  it("thiếu quá 0,2 đơn vị là đặt, kể cả món đặt theo thùng", () => {
    expect(planQty(plan({ step: 24, safety: 0.3, demand: () => 0 })).qty).toBe(
      24
    );
  });

  it("hàng đang về đã đủ hoặc món không bán thì không đặt", () => {
    expect(
      planQty(plan({ arrivals: [{ day: "2026-12-02", qty: 8, last: null }] }))
        .qty
    ).toBe(0);
    expect(planQty(plan({ demand: () => 0 })).qty).toBe(0);
  });
});

describe("safetyStock", () => {
  it("món có bán luôn chừa ít nhất 1 đơn vị, món không bán thì không", () => {
    expect(safetyStock(0.4, 0.1, 3)).toBe(1);
    expect(safetyStock(5, 2, 4)).toBe(5.12);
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

describe("reviewDays", () => {
  it("số ngày giữa hai lần đặt của Nhóm, mặc định 1", () => {
    const at = (day: string) => ({
      id: day,
      group_id: "g",
      placed_at: `2026-12-${day}T21:00:00+07:00`,
    });
    expect(reviewDays([at("01"), at("04"), at("07")], "g")).toBe(3);
    expect(reviewDays([at("01")], "g")).toBe(1);
  });
});

describe("nextOrderDay: 2 ngày đặt 1 lần", () => {
  const next = (today: string, ...days: string[]) =>
    nextOrderDay(
      days.map((d) => ({ id: d, placed_at: `${d}T21:30:00+07:00` })),
      today
    );

  it("đếm từ lần đặt gần nhất", () => {
    expect(next("2027-01-02", "2027-01-01")).toBe("2027-01-03");
    expect(next("2027-01-03", "2027-01-01")).toBe("2027-01-03");
  });

  it("đang đặt hôm nay thì hôm nay vẫn là ngày đặt", () => {
    expect(next("2027-01-03", "2027-01-01", "2027-01-03")).toBe("2027-01-03");
  });

  it("đặt trễ thì lịch dời theo ngày đặt thật", () => {
    expect(next("2027-01-04", "2027-01-01")).toBe("2027-01-04");
    expect(next("2027-01-05", "2027-01-01", "2027-01-04")).toBe("2027-01-06");
  });

  it("đặt sớm thì cũng đếm lại từ lần đặt gần nhất", () => {
    expect(next("2027-01-03", "2027-01-01", "2027-01-02")).toBe("2027-01-04");
  });

  it("chưa có đơn nào từ khi đổi nhịp thì hôm nay đặt được", () => {
    expect(next("2026-12-31", "2026-12-29")).toBe("2026-12-31");
  });
});

describe("realDemand", () => {
  it("ngày hết hàng hoặc thiếu số lấy theo mức bán thường", () => {
    const usage = itemUsage(steady("a", 3));
    usage.used.set("2026-12-30", 1);
    usage.empty.add("2026-12-30");
    const demand = realDemand(usage);
    expect(demand("2026-12-29")).toBe(3);
    expect(demand("2026-12-30")).toBe(3);
    expect(demand("2027-01-05")).toBe(3);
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

describe("calmSpike: một ngày đông đột xuất không kéo mức dùng lên", () => {
  it("ngày cao nhất bị hạ về bằng ngày cao thứ hai", () => {
    expect(calmSpike([3, 3, 4, 3, 20, 3, 3])).toEqual([3, 3, 4, 3, 4, 3, 3]);
  });

  it("đông hai ngày trở lên là nhu cầu thật nên giữ nguyên", () => {
    const busy = [3, 3, 9, 3, 9, 3, 3];
    expect(calmSpike(busy)).toEqual(busy);
  });

  it("món lâu lâu mới dùng thì giữ nguyên", () => {
    const rare = [0, 0, 0, 1, 0, 0, 0];
    expect(calmSpike(rare)).toEqual(rare);
  });
});

describe("habit: học theo số quán thật sự đặt", () => {
  it("quán đặt hơn nhiều lần thì tăng theo", () => {
    expect(habit([2, 2, 0, 3, 2, 2], 4, false)).toBe(2);
  });

  it("một lần đặt lệch hẳn thì bỏ qua", () => {
    expect(habit([0, 0, 15, 0, 0, 0], 4, false)).toBe(0);
  });

  it("chưa đủ 5 lần đặt thì chưa học", () => {
    expect(habit([3, 3, 3, 3], 4, false)).toBe(0);
  });

  it("tăng tối đa một ngày dùng, giảm tối đa nửa ngày dùng", () => {
    expect(habit([9, 9, 9, 9, 9], 4, false)).toBe(4);
    expect(habit([-9, -9, -9, -9, -9], 4, false)).toBe(-2);
  });

  it("vừa hết hàng trong 14 ngày thì không giảm", () => {
    expect(habit([-3, -3, -3, -3, -3], 4, true)).toBe(0);
  });
});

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

  it("một thứ Hai đông đột xuất không làm mọi thứ Hai sau tăng theo", () => {
    const usage = itemUsage(steady("a", 3));
    usage.used.set("2026-12-14", 30);
    const model = learn(new Map([["a", usage]]), ["a"], "a", "2026-12-30")!;
    expect(model.demand("2027-01-04")).toBe(3);
    expect(model.demand("2027-01-05")).toBe(3);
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

  it("ngày chưa đủ số liệu thì mô phỏng theo đơn thật của quán", () => {
    const recent = DAYS.filter((day) => day >= "2026-12-18");
    const fresh: ReplayData = {
      ...data(),
      movements: recent.flatMap((day) => [
        mv("a", "receive", 3, `${day}T15:00`),
        mv("a", "count", 1, `${day}T21:00`),
      ]),
      orders: ["2026-12-10", ...recent].map((day) => ({
        id: day,
        group_id: "g",
        placed_at: `${day}T21:30:00+07:00`,
      })),
      lines: ["2026-12-10", ...recent].map((day) => ({
        id: `l${day}`,
        order_id: day,
        item_id: "a",
        qty: 3,
      })),
      receipts: [
        {
          order_line_id: "l2026-12-10",
          created_at: "2026-12-11T15:00:00+07:00",
        },
        ...recent.slice(1).map((day, i) => ({
          order_line_id: `l${recent[i]}`,
          created_at: `${day}T15:00:00+07:00`,
        })),
      ],
    };
    const { score } = replay(fresh);
    expect(score.actual.stockouts).toBe(0);
    expect(score.suggested.stockouts).toBe(0);
    expect(score.lastDay).toBe("2026-12-30");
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

describe("forecast", () => {
  const NOW = "2026-12-31T10:00:00+07:00";
  const low = (extra: Partial<ReplayData> = {}): ReplayData => ({
    ...data(),
    movements: [
      mv("a", "receive", 97, "2026-11-30T15:00"),
      ...DAYS.map((day, i) =>
        mv("a", "count", 97 - 3 * (i + 1), `${day}T21:00`)
      ),
    ],
    orders: [],
    lines: [],
    ...extra,
  });

  it("đoán mai và ngày kia, coi như hôm nay đặt đúng đề xuất", () => {
    const { later } = forecast(low(), NOW);
    expect(later.map((d) => d.day)).toEqual(["2027-01-01", "2027-01-02"]);
    expect(later.map((d) => d.rows[0])).toMatchObject([
      { itemId: "a", guessed: true, onHand: 1, incoming: 9, qty: 0 },
      { itemId: "a", guessed: true, onHand: 7, incoming: 0, qty: 6 },
    ]);
    expect(later.map((d) => d.ordering)).toEqual([false, true]);
  });

  it("mỗi lần đặt đủ dùng tới hết ngày chuyến hàng sau về", () => {
    const row = (every: string) =>
      forecast(
        low({ orders: [{ id: "o", group_id: "g", placed_at: every }] }),
        NOW
      );
    const due = row("2026-12-29T21:30:00+07:00");
    expect(due).toMatchObject({ ordering: true, nextOrder: "2026-12-31" });
    expect(due.rows[0].qty).toBe(3 * 5 + 1 - 7);
  });

  it("hôm qua vừa đặt thì hôm nay không đề xuất, kỳ tới là mai", () => {
    const result = forecast(
      low({
        orders: [
          { id: "o", group_id: "g", placed_at: "2026-12-30T21:30:00+07:00" },
        ],
      }),
      NOW
    );
    expect(result).toMatchObject({ ordering: false, nextOrder: "2027-01-01" });
    expect(result.rows[0]).toMatchObject({ qty: 0, onHand: 7, rate: 3 });
    expect(result.later.map((d) => d.ordering)).toEqual([true, false]);
    expect(result.later[0].rows[0].qty).toBeGreaterThan(0);
  });

  it("đơn nhóm Đóng gói không làm đổi ngày đặt của các nhóm khác", () => {
    const placed = (group_id: string, day: string) => ({
      id: `${group_id}${day}`,
      group_id,
      placed_at: `${day}T21:30:00+07:00`,
    });
    const orders = [placed("g", "2026-12-30"), placed("p", "2026-12-31")];
    expect(
      forecast(low({ orders }), "2027-01-01T10:00:00+07:00")
    ).toMatchObject({ ordering: true, nextOrder: "2027-01-01" });
  });

  it("mức tối đa tính chung các đơn đã đặt trong ngày", () => {
    const qty = (sheet: object, placed = 0) => {
      const at = "2026-12-31T21:00:00+07:00";
      return forecast(
        low({
          items: [{ ...item("a", "g"), sheet: sheet as never }],
          orders: [{ id: "o", group_id: "g", placed_at: at }],
          lines: [{ id: "l", order_id: "o", item_id: "a", qty: placed }],
        }),
        NOW
      ).rows[0].qty;
    };
    expect(qty({})).toBe(9);
    expect(qty({ max_order: 5 })).toBe(5);
    expect(qty({ max_order: 5 }, 3)).toBe(2);
    expect(qty({ max_order: 5 }, 5)).toBe(0);
    expect(qty({ max_order: "x" })).toBe(9);
  });

  it("trà không đường chừa dư nửa đơn vị thay vì ít nhất 1", () => {
    const base = low();
    const at = (name: string, left: number) =>
      forecast(
        {
          ...base,
          items: [{ ...item("a", "g"), name }],
          movements: [
            ...base.movements,
            mv("a", "receive", left + 3 - 7, "2026-12-31T15:00"),
            mv("a", "count", left, "2026-12-31T21:00"),
          ],
        },
        "2026-12-31T21:05:00+07:00"
      ).rows[0].qty;
    expect(at("Trà mẫu", 12)).toBe(1);
    expect(at("Trà mẫu (không đường)", 12)).toBe(1);
    expect(at("Trà mẫu", 12.4)).toBe(1);
    expect(at("Trà mẫu (không đường)", 12.4)).toBe(0);
    expect(at("Sữa mẫu (không đường)", 12.4)).toBe(at("Sữa mẫu", 12.4));
  });

  it("Kiểm kho xong hôm nay thì mai chỉ trừ mức dùng của ngày mai", () => {
    const base = low();
    const { rows, later } = forecast(
      {
        ...base,
        movements: [...base.movements, mv("a", "count", 4, "2026-12-31T21:00")],
      },
      "2026-12-31T21:05:00+07:00"
    );
    expect(rows[0]).toMatchObject({ guessed: false, onHand: 4, qty: 9 });
    expect(later[0].rows[0]).toMatchObject({ onHand: 1, incoming: 9, qty: 0 });
  });

  it("Lô đã hết hạn không gánh thay mức dùng của ngày sau", () => {
    const base = low();
    const { later } = forecast(
      {
        ...base,
        items: base.items.map((i) => ({
          ...i,
          shelf_life: 35,
          shelf_life_unit: "day" as const,
        })),
        movements: [
          mv("a", "receive", 91, "2026-11-30T15:00", {
            mfg_date: "2026-11-20",
          }),
          mv("a", "receive", 6, "2026-11-30T15:01", {
            mfg_date: "2026-12-20",
          }),
          ...DAYS.map((day, i) =>
            mv("a", "count", 97 - 3 * (i + 1), `${day}T21:00`)
          ),
        ],
      },
      NOW
    );
    expect(later[0].rows[0].onHand).toBe(0);
  });

  it("hàng hết hạn trong lúc chờ thì ngày sau không còn tính vào tồn", () => {
    const base = low();
    const { later } = forecast(
      {
        ...base,
        items: base.items.map((i) => ({
          ...i,
          shelf_life: 33,
          shelf_life_unit: "day" as const,
        })),
        movements: base.movements.map((m) =>
          m.kind === "receive" ? { ...m, mfg_date: "2026-11-29" } : m
        ),
      },
      NOW
    );
    expect(later[0].rows[0].onHand).toBe(0);
  });

  it("đề xuất hôm nay tính từ lần Kiểm kho gần nhất", () => {
    const result = forecast(low(), NOW);
    expect(result.day).toBe("2026-12-31");
    expect(result.countedOn).toBe("2026-12-30");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      itemId: "a",
      groupId: "g",
      onHand: 7,
      incoming: 0,
      rate: 3,
      learned: 0,
      countedOn: "2026-12-30",
      qty: 9,
    });
  });

  it("Kiểm kho xong hôm nay thì không trừ mức dùng của hôm nay nữa", () => {
    const base = low();
    const [row] = forecast(
      {
        ...base,
        movements: [...base.movements, mv("a", "count", 7, "2026-12-31T21:00")],
      },
      "2026-12-31T21:05:00+07:00"
    ).rows;
    expect(row.countedOn).toBe("2026-12-31");
    expect(row.onHand).toBe(7);
    expect(row.qty).toBe(6);
  });

  it("đã đặt hôm nay rồi thì không đề xuất đặt thêm", () => {
    const placed = low({
      orders: [
        { id: "o", group_id: "g", placed_at: "2026-12-31T09:00:00+07:00" },
      ],
      lines: [{ id: "l", order_id: "o", item_id: "a", qty: 9 }],
    });
    const [row] = forecast(placed, NOW).rows;
    expect(row.incoming).toBe(9);
    expect(row.qty).toBe(0);
  });

  it("trước 7h sáng vẫn là ngày hôm trước", () => {
    expect(forecast(low(), "2026-12-31T06:00:00+07:00").day).toBe("2026-12-30");
  });

  it("lần Kiểm kho đã hủy không tính là lần gần nhất", () => {
    const base = low();
    const wrong = mv("a", "count", 50, "2026-12-31T08:00");
    const undo = mv("a", "void", 0, "2026-12-31T08:05", { voids_id: wrong.id });
    const result = forecast(
      { ...base, movements: [...base.movements, wrong, undo] },
      NOW
    );
    expect(result.countedOn).toBe("2026-12-30");
    expect(result.rows[0].onHand).toBe(7);
  });

  it("máy chạy chậm giờ vẫn tính lần Kiểm kho vừa lưu", () => {
    const base = low();
    const fresh = mv("a", "count", 1, "2026-12-31T10:03");
    const result = forecast(
      { ...base, movements: [...base.movements, fresh] },
      NOW
    );
    expect(result.countedOn).toBe("2026-12-31");
    expect(result.rows[0].onHand).toBe(1);
  });

  it("món chưa đủ số liệu thì đếm riêng, nhóm Đóng gói và món ẩn bỏ qua", () => {
    const result = forecast(
      {
        ...low(),
        items: [
          item("a", "g"),
          item("c", "g"),
          item("b", "p"),
          { ...item("d", "g"), is_hidden: true },
        ],
      },
      NOW
    );
    expect(result.rows.map((r) => r.itemId)).toEqual(["a"]);
    expect(result.unknown).toBe(1);
  });

  it("quán hay đặt nhiều hơn đề xuất thì lần sau tăng theo, còn dư thì vẫn thôi", () => {
    const base = low();
    const counted = periodDays("2027-01-14", 30);
    const days = counted.slice(-16).filter((_, i) => i % 2 === 0);
    const generous: ReplayData = {
      ...base,
      movements: counted.flatMap((day) => [
        mv("a", "receive", 3, `${day}T15:00`),
        mv("a", "count", 20, `${day}T21:00`),
      ]),
      orders: days.map((day) => ({
        id: day,
        group_id: "g",
        placed_at: `${day}T21:30:00+07:00`,
      })),
      lines: days.map((day) => ({
        id: `l${day}`,
        order_id: day,
        item_id: "a",
        qty: 6,
      })),
      receipts: days.slice(0, -1).map((day, i) => ({
        order_line_id: `l${day}`,
        created_at: `${days[i + 1]}T15:00:00+07:00`,
      })),
    };
    const NIGHT = "2027-01-15T21:30:00+07:00";
    expect(forecast(generous, NIGHT).rows[0]).toMatchObject({
      qty: 0,
      learned: 0,
    });
    const [row] = forecast(
      {
        ...generous,
        movements: [
          ...generous.movements,
          mv("a", "count", 1, "2027-01-15T21:00"),
        ],
      },
      NIGHT
    ).rows;
    expect(row.learned).toBe(3);
    expect(row.qty).toBeGreaterThan(3);
  });

  const OLD = periodDays("2026-12-28", 30);

  it("quán đặt sáng và tối đều đúng mức thì không bị coi là đặt dư", () => {
    const morning = (day: string) => `${day}T09:00:00+07:00`;
    const night = (day: string) => `${day}T21:30:00+07:00`;
    const twice: ReplayData = {
      ...low(),
      movements: OLD.flatMap((day) => [
        mv("a", "receive", 3, `${day}T15:00`),
        mv("a", "count", 4, `${day}T21:00`),
      ]),
      orders: OLD.flatMap((day) => [
        { id: `s${day}`, group_id: "g", placed_at: morning(day) },
        { id: `t${day}`, group_id: "g", placed_at: night(day) },
      ]),
      lines: OLD.flatMap((day) => [
        { id: `ls${day}`, order_id: `s${day}`, item_id: "a", qty: 1 },
        { id: `lt${day}`, order_id: `t${day}`, item_id: "a", qty: 2 },
      ]),
      receipts: OLD.slice(1).flatMap((day, i) =>
        ["ls", "lt"].map((id) => ({
          order_line_id: `${id}${OLD[i]}`,
          created_at: `${day}T15:00:00+07:00`,
        }))
      ),
    };
    expect(forecast(twice, "2026-12-29T08:00:00+07:00").rows[0].learned).toBe(
      0
    );
  });

  it("lần đặt mà món đã lâu không đếm thì không dùng để học", () => {
    const base = low();
    const days = OLD.slice(-6);
    const stale: ReplayData = {
      ...base,
      movements: [
        mv("a", "receive", 75, "2026-11-30T15:00"),
        ...OLD.slice(0, -6).map((day, i) =>
          mv("a", "count", 75 - 3 * (i + 1), `${day}T21:00`)
        ),
      ],
      orders: days.map((day) => ({
        id: day,
        group_id: "g",
        placed_at: `${day}T21:30:00+07:00`,
      })),
      lines: [],
    };
    const [row] = forecast(stale, "2026-12-29T10:00:00+07:00").rows;
    expect(row.qty).toBeGreaterThan(0);
    expect(row.learned).toBe(0);
  });

  it("quán chưa Kiểm kho lần nào", () => {
    expect(forecast({ ...low(), movements: [] }, NOW)).toMatchObject({
      countedOn: null,
      rows: [],
    });
  });
});
