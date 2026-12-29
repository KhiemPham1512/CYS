import { describe, expect, it } from "vitest";
import type { Movement } from "./ledger";
import {
  compareUsage,
  cupEstimate,
  itemUsage,
  periodDays,
  stockDay,
  usageByItem,
  usageRows,
  weekdayAverages,
} from "./usage";

let seq = 0;
function mv(
  kind: Movement["kind"],
  qty: number,
  at: string,
  extra: Partial<Movement> = {}
): Movement {
  seq += 1;
  return {
    seq,
    id: `m${seq}`,
    item_id: "a",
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
const count = (qty: number, at: string) => mv("count", qty, at);
const days = (movements: Movement[]) =>
  Object.fromEntries(itemUsage(movements).used);

describe("stockDay", () => {
  it("trước 7h sáng tính cho ngày hôm trước", () => {
    expect(stockDay("2026-12-02T06:59:00+07:00")).toBe("2026-12-01");
    expect(stockDay("2026-12-02T07:00:00+07:00")).toBe("2026-12-02");
  });
});

describe("itemUsage", () => {
  it("dùng = đếm trước + nhận − trả hư − bỏ − đếm sau", () => {
    expect(
      days([
        count(10, "2026-12-01T21:00"),
        mv("receive", 6, "2026-12-02T15:00", { mfg_date: "2026-12-01" }),
        mv("return_damaged", 1, "2026-12-02T16:00", { mfg_date: "2026-12-01" }),
        mv("discard", 2, "2026-12-02T17:00", { mfg_date: "2026-12-01" }),
        count(8, "2026-12-02T21:00"),
      ])
    ).toEqual({ "2026-12-02": 5 });
  });

  it("chỉ trừ số thật đã bỏ khi bỏ trùng Lô", () => {
    const usage = itemUsage([
      mv("receive", 2, "2026-12-01T15:00", { mfg_date: "2026-11-01" }),
      count(2, "2026-12-01T21:00"),
      mv("discard", 2, "2026-12-02T09:00", { mfg_date: "2026-11-01" }),
      mv("discard", 2, "2026-12-02T09:01", { mfg_date: "2026-11-01" }),
      mv("receive", 3, "2026-12-02T15:00", { mfg_date: "2026-12-01" }),
      count(1, "2026-12-02T21:00"),
    ]);
    expect(usage.used.get("2026-12-02")).toBe(2);
    expect(usage.discarded.get("2026-12-02")).toBe(2);
  });

  it("chỉ lấy lần đếm cuối trong ngày, bỏ lần đã hủy", () => {
    const wrong = count(99, "2026-12-02T21:30");
    expect(
      days([
        count(10, "2026-12-01T21:00"),
        count(9, "2026-12-02T12:00"),
        count(7, "2026-12-02T21:00"),
        wrong,
        mv("void", 0, "2026-12-02T21:31", { voids_id: wrong.id }),
      ])
    ).toEqual({ "2026-12-02": 3 });
  });

  it("ngày không Kiểm kho thì chia đều khoảng trống", () => {
    expect(
      days([count(10, "2026-12-01T21:00"), count(4, "2026-12-04T21:00")])
    ).toEqual({ "2026-12-02": 2, "2026-12-03": 2, "2026-12-04": 2 });
  });

  it("đếm hàng trước rồi sáng sau mới bấm nhận: gộp ngày âm với ngày vọt sau", () => {
    expect(
      days([
        count(10, "2026-12-01T21:00"),
        count(8, "2026-12-02T21:00"),
        count(12, "2026-12-03T21:00"),
        mv("receive", 6, "2026-12-04T08:00"),
        count(10, "2026-12-04T21:00"),
      ])
    ).toEqual({ "2026-12-02": 2, "2026-12-03": 2, "2026-12-04": 2 });
  });

  it("bấm nhận trước khi hàng được đếm: gộp ngày âm với ngày vọt trước", () => {
    expect(
      days([
        count(10, "2026-12-01T21:00"),
        mv("receive", 6, "2026-12-02T15:00"),
        count(8, "2026-12-02T21:00"),
        count(12, "2026-12-03T21:00"),
        count(10, "2026-12-04T21:00"),
      ])
    ).toEqual({ "2026-12-02": 2, "2026-12-03": 2, "2026-12-04": 2 });
  });

  it("quên bấm nhận hẳn một đơn: chỉ bỏ ngày âm, giữ các ngày quanh nó", () => {
    expect(
      days([
        count(10, "2026-12-01T21:00"),
        count(8, "2026-12-02T21:00"),
        count(6, "2026-12-03T21:00"),
        count(26, "2026-12-04T21:00"),
        count(24, "2026-12-05T21:00"),
      ])
    ).toEqual({ "2026-12-02": 2, "2026-12-03": 2, "2026-12-05": 2 });
  });

  it("gộp rồi ngày hết hàng vẫn đánh dấu đúng ngày hết", () => {
    const usage = itemUsage([
      count(6, "2026-12-01T21:00"),
      count(0, "2026-12-02T21:00"),
      count(3, "2026-12-03T21:00"),
      mv("receive", 6, "2026-12-04T08:00"),
      count(7, "2026-12-04T21:00"),
    ]);
    expect([...usage.empty]).toEqual(["2026-12-02"]);
  });

  it("chỉ có một khoảng và âm thì coi như chưa có số", () => {
    expect(
      days([count(1, "2026-12-01T21:00"), count(5, "2026-12-02T21:00")])
    ).toEqual({});
  });

  it("quán mới mới đếm một lần thì chưa có số", () => {
    expect(days([count(10, "2026-12-01T21:00")])).toEqual({});
  });

  it("ngày kết thúc hết hàng được đánh dấu", () => {
    const usage = itemUsage([
      count(3, "2026-12-01T21:00"),
      count(0, "2026-12-02T21:00"),
    ]);
    expect([...usage.empty]).toEqual(["2026-12-02"]);
  });
});

describe("usageRows", () => {
  const usage = usageByItem([
    count(10, "2026-12-04T21:00"),
    count(8, "2026-12-05T21:00"),
    count(7, "2026-12-06T21:00"),
    count(0, "2026-12-07T21:00"),
    { ...count(20, "2026-12-06T21:00"), item_id: "b" },
    { ...count(10, "2026-12-07T21:00"), item_id: "b" },
  ]);

  it("periodDays lùi từ ngày cuối, cũ trước", () => {
    expect(periodDays("2026-12-07", 3)).toEqual([
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
  });

  it("mỗi món một dòng: mức từng ngày, trung bình, so kỳ trước, số ngày hết", () => {
    const days = periodDays("2026-12-07", 2);
    expect(usageRows(usage, ["a", "b", "c"], days)).toEqual([
      {
        id: "a",
        series: [1, 7],
        total: 8,
        average: 4,
        change: 100,
        emptyDays: 1,
        discarded: 0,
      },
      {
        id: "b",
        series: [null, 10],
        total: 10,
        average: 10,
        change: null,
        emptyDays: 0,
        discarded: 0,
      },
    ]);
  });

  it("món chỉ có bỏ hàng trong kỳ vẫn hiện, trung bình là null", () => {
    const thrown = new Map([
      [
        "a",
        {
          used: new Map<string, number>(),
          discarded: new Map([["2026-12-07", 2]]),
          empty: new Set<string>(),
        },
      ],
    ]);
    expect(usageRows(thrown, ["a"], periodDays("2026-12-07", 2))).toMatchObject(
      [{ average: null, total: 0, discarded: 2, change: null }]
    );
  });

  it("ngoài kỳ có số thì không có dòng nào", () => {
    expect(usageRows(usage, ["a"], periodDays("2026-11-01", 7))).toEqual([]);
  });

  it("trung bình theo thứ, thứ chưa có số là null", () => {
    const days = periodDays("2026-12-08", 9);
    expect(weekdayAverages([4, 1, 1, 1, 1, null, 2, 8, 3], days)).toEqual([
      6,
      2,
      1,
      1,
      1,
      null,
      2,
    ]);
  });

  it("ước tính ly: chỉ món Ly tính bằng Cây, mỗi cây 25 ly", () => {
    const week = usageByItem([
      count(10, "2026-11-30T21:00"),
      count(3, "2026-12-07T21:00"),
    ]);
    const items = [
      { id: "a", name: "Ly nhựa lớn", unit: "Cây" },
      { id: "b", name: "Nắp ly lớn", unit: "Thùng" },
    ];
    expect(cupEstimate(week, items, periodDays("2026-12-07", 7))).toBe(175);
  });

  it("có ngày chưa có số thì không ước tính ly", () => {
    const items = [{ id: "a", name: "Ly nhựa lớn", unit: "Cây" }];
    expect(cupEstimate(usage, items, periodDays("2026-12-07", 7))).toBeNull();
  });
});

describe("compareUsage", () => {
  const branch = (suffix: string, after: number) => ({
    groups: [{ id: `g${suffix}`, name: "Trà" }],
    items: [
      {
        id: `x${suffix}`,
        group_id: `g${suffix}`,
        name: "Trà Ô long",
        unit: "Bao",
      },
    ],
    usage: usageByItem([
      { ...count(10, "2026-12-06T21:00"), item_id: `x${suffix}` },
      { ...count(after, "2026-12-07T21:00"), item_id: `x${suffix}` },
    ]),
  });

  it("ghép món cùng tên giữa các quán, quán không có số là null", () => {
    const empty = { groups: [], items: [], usage: usageByItem([]) };
    expect(
      compareUsage(
        [branch("1", 7), branch("2", 4), empty],
        "Trà",
        periodDays("2026-12-07", 7)
      )
    ).toEqual([{ name: "Trà Ô long", unit: "Bao", averages: [3, 6, null] }]);
  });

  it("cùng tên nhưng khác đơn vị thì không ghép chung một hàng", () => {
    const boxed = branch("2", 4);
    boxed.items[0].unit = "Thùng";
    expect(
      compareUsage([branch("1", 7), boxed], "Trà", periodDays("2026-12-07", 7))
    ).toEqual([
      { name: "Trà Ô long", unit: "Thùng", averages: [null, 6] },
      { name: "Trà Ô long", unit: "Bao", averages: [3, null] },
    ]);
  });
});
