import { describe, expect, it } from "vitest";
import type { Movement } from "../stock/ledger";
import {
  isTea,
  mfgText,
  teaDates,
  teaDay,
  teaOutAuto,
  teaPayload,
  teaRemaining,
  teaSlot,
  teaStock,
  teaUsedGuess,
  undatedTeas,
} from "./teaSheet";

const SHIFTS = [
  "08:00:00",
  "12:00:00",
  "12:00:00",
  "17:00:00",
  "17:00:00",
  "23:00:00",
];
const DAY = "2026-12-28";
const TEA = new Set(["green", "black"]);

const at = (time: string, day = DAY) => `${day}T${time}:00+07:00`;

let seq = 0;
function mv(
  item_id: string,
  kind: Movement["kind"],
  qty: number,
  created_at: string,
  extra: Partial<Movement> = {}
): Movement {
  seq += 1;
  return {
    seq,
    id: `m${seq}`,
    item_id,
    kind,
    qty,
    created_at,
    qty_text: null,
    mfg_date: null,
    expected_qty: null,
    batch_id: null,
    entered_on: null,
    from_mfg_date: null,
    voids_id: null,
    created_by: "user-1",
    note: null,
    ...extra,
  };
}

const receive = (item: string, qty: number, time: string, mfg?: string) =>
  mv(item, "receive", qty, time, { mfg_date: mfg ?? null });

describe("isTea", () => {
  it("chỉ món có cờ tea trong dữ liệu tờ", () => {
    expect(isTea({ sheet: { tea: true } })).toBe(true);
    expect(isTea({ sheet: { category: "TRÀ" } })).toBe(false);
    expect(isTea({ sheet: null })).toBe(false);
  });
});

describe("teaSlot", () => {
  it("trước giờ bắt đầu Ca 3 là Ca 1+2, từ đó trở đi là Ca 3", () => {
    expect(teaSlot(at("07:30"), SHIFTS)).toBe("ca12");
    expect(teaSlot(at("16:59"), SHIFTS)).toBe("ca12");
    expect(teaSlot(at("17:00"), SHIFTS)).toBe("ca3");
    expect(teaSlot(at("23:40"), SHIFTS)).toBe("ca3");
  });
});

describe("teaOutAuto", () => {
  it("gộp Ghi dùng theo ca, món và Ngày sản xuất của Lô bị trừ", () => {
    const list = [
      receive("green", 2, at("09:00", "2026-12-20"), "2026-12-01"),
      receive("green", 9, at("09:00", "2026-12-21"), "2026-12-10"),
      mv("green", "use", 1, at("10:00")),
      mv("green", "use", 2, at("11:00")),
      mv("green", "use", 1, at("19:00")),
    ];

    expect(teaOutAuto(list, TEA, DAY, SHIFTS)).toEqual([
      { slot: "ca12", item_id: "green", mfg_date: "2026-12-01", qty: 2 },
      { slot: "ca12", item_id: "green", mfg_date: "2026-12-10", qty: 1 },
      { slot: "ca3", item_id: "green", mfg_date: "2026-12-10", qty: 1 },
    ]);
  });

  it("bỏ Ghi dùng đã Hủy, món không phải trà và ngày khác", () => {
    const voidedUse = mv("green", "use", 1, at("10:00"));
    const list = [
      receive("green", 9, at("09:00", "2026-12-20"), "2026-12-01"),
      receive("milk", 9, at("09:00", "2026-12-20")),
      mv("green", "use", 1, at("10:00", "2026-12-27")),
      voidedUse,
      mv("green", "use", 0, at("10:05"), { voids_id: voidedUse.id }),
      mv("milk", "use", 1, at("10:00")),
    ];

    expect(teaOutAuto(list, TEA, DAY, SHIFTS)).toEqual([]);
  });

  it("phần dùng vượt tồn và phần trống Ngày sản xuất gộp thành một dòng không ngày", () => {
    const list = [
      receive("black", 1, at("09:00", "2026-12-20")),
      mv("black", "use", 3, at("10:00")),
    ];

    expect(teaOutAuto(list, TEA, DAY, SHIFTS)).toEqual([
      { slot: "ca12", item_id: "black", mfg_date: null, qty: 3 },
    ]);
  });
});

describe("teaOutAuto: sửa và giới hạn", () => {
  it("sửa một lần Ghi dùng thì vẫn tính vào ca của lần ghi gốc", () => {
    const stocked = receive(
      "green",
      9,
      at("09:00", "2026-12-20"),
      "2026-12-01"
    );
    const first = mv("green", "use", 5, at("10:00"));
    const undo = mv("green", "void", 0, at("18:00"), { voids_id: first.id });
    const second = mv("green", "use", 4, at("18:00"));
    const undoAgain = mv("green", "void", 0, at("19:00"), {
      voids_id: second.id,
    });
    const third = mv("green", "use", 3, at("19:00"));
    const list = [stocked, first, undo, second, undoAgain, third];

    expect(teaOutAuto(list, TEA, DAY, SHIFTS)).toEqual([
      { slot: "ca12", item_id: "green", mfg_date: "2026-12-01", qty: 3 },
    ]);
  });

  it("một ca dùng hơn 2 Ngày sản xuất thì các ngày sau gộp vào dòng thứ hai", () => {
    const list = [
      receive("green", 1, at("09:00", "2026-12-20"), "2026-12-01"),
      receive("green", 1, at("09:00", "2026-12-21"), "2026-12-05"),
      receive("green", 4, at("09:00", "2026-12-22"), "2026-12-10"),
      mv("green", "use", 4, at("10:00")),
    ];

    expect(teaOutAuto(list, TEA, DAY, SHIFTS)).toEqual([
      { slot: "ca12", item_id: "green", mfg_date: "2026-12-01", qty: 1 },
      { slot: "ca12", item_id: "green", mfg_date: "2026-12-05", qty: 3 },
    ]);
    expect(
      teaUsedGuess(
        [...list.slice(0, 3), mv("green", "count", 2, at("22:00"))],
        TEA,
        DAY
      )
    ).toEqual([
      { item_id: "green", mfg_date: "2026-12-01", qty: 1 },
      { item_id: "green", mfg_date: "2026-12-05", qty: 3 },
    ]);
  });
});

describe("teaDay", () => {
  const MFG = "2026-12-01";
  const LATER = "2026-12-10";
  const stocked = () => [
    receive("green", 20, at("09:00", "2026-12-20"), MFG),
    receive("black", 20, at("09:00", "2026-12-20"), MFG),
  ];
  const line = (
    slot: "ca12" | "ca3",
    qty: number,
    item_id = "green",
    mfg_date: string | null = MFG
  ) => ({ slot, item_id, mfg_date, qty });
  const savedAt = (time: string, ...lines: ReturnType<typeof line>[]) =>
    lines.map((l) => ({ ...l, created_at: at(time) }));
  const run = (list: Movement[], saved: ReturnType<typeof savedAt> = []) =>
    teaDay(list, saved, TEA, DAY, SHIFTS);

  it("chưa lưu, đủ Ghi dùng cả hai ca thì tự động", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 2, at("10:00")),
      mv("green", "use", 1, at("18:00")),
    ];
    expect(run(list)).toEqual({
      source: "auto",
      lines: [line("ca12", 2), line("ca3", 1)],
      missing: [],
      uncounted: [],
    });
  });

  it("thiếu ca nào thì nói rõ ca đó, vẫn giữ số của ca đã có để điền sẵn", () => {
    expect(
      run([...stocked(), mv("green", "use", 2, at("10:00"))])
    ).toMatchObject({
      source: "missing",
      lines: [line("ca12", 2)],
      missing: ["ca3"],
    });
    expect(run(stocked()).missing).toEqual(["ca12", "ca3"]);
  });

  it("ca đã lưu dùng số đã lưu, ca chưa lưu lấy từ Ghi dùng", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 2, at("10:00")),
      mv("green", "use", 1, at("18:00")),
    ];
    expect(run(list, savedAt("20:00", line("ca3", 5)))).toMatchObject({
      source: "manual",
      lines: [line("ca12", 2), line("ca3", 5)],
      missing: [],
    });
  });

  it("Ghi dùng thêm sau khi lưu thì cộng vào số đã lưu", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 1, at("18:00")),
      mv("green", "count", 15, at("21:00")),
      mv("green", "use", 1, at("21:30")),
      mv("black", "use", 2, at("21:31")),
    ];
    expect(run(list, savedAt("21:10", line("ca3", 4))).lines).toEqual([
      line("ca3", 5),
      line("ca3", 2, "black"),
    ]);
  });

  it("trả lại sau khi lưu thì trừ khỏi đúng ca của lần ghi, không xuống dưới 0", () => {
    const morning = mv("green", "use", 1, at("10:00"));
    const evening = mv("green", "use", 1, at("18:00"));
    const undo = (use: Movement) =>
      mv("green", "void", 0, at("22:00"), { voids_id: use.id });
    const list = [...stocked(), morning, evening, undo(morning), undo(evening)];
    const saved = [
      ...savedAt("16:00", line("ca12", 3)),
      ...savedAt("21:00", line("ca3", 1)),
    ];
    expect(run(list, saved).lines).toEqual([line("ca12", 2)]);
  });

  it("trả lại Lô khác ngày với số đã lưu thì trừ ở ngày còn số", () => {
    const use = mv("green", "use", 1, at("18:00"));
    const list = [
      ...stocked(),
      use,
      mv("green", "void", 0, at("22:00"), { voids_id: use.id }),
    ];
    expect(
      run(list, savedAt("21:00", line("ca3", 2, "green", LATER))).lines
    ).toEqual([line("ca3", 1, "green", LATER)]);
  });

  it("lưu lại sau lần ghi thêm thì không cộng hai lần", () => {
    const list = [...stocked(), mv("green", "use", 1, at("21:30"))];
    expect(run(list, savedAt("21:40", line("ca3", 5))).lines).toEqual([
      line("ca3", 5),
    ]);
  });

  it("Kiểm kho thiếu so với sổ thì điền vào Ca 3 khi Ca 1+2 có Ghi dùng trà", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 2, at("10:00")),
      mv("green", "use", 1, at("18:00")),
      mv("green", "count", 16, at("21:00")),
      mv("black", "count", 19, at("21:00")),
    ];
    expect(run(list)).toMatchObject({
      source: "auto",
      uncounted: [
        { item_id: "green", mfg_date: MFG, qty: 1 },
        { item_id: "black", mfg_date: MFG, qty: 1 },
      ],
    });
  });

  it("Ca 1+2 không có Ghi dùng trà thì Kiểm kho lệch không ghi vào phiếu", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 1, at("18:00")),
      mv("green", "count", 16, at("21:00")),
    ];
    expect(run(list).uncounted).toEqual([]);
    expect(run(list, savedAt("16:30", line("ca12", 2))).uncounted).toEqual([]);
  });

  it("Ghi dùng hoặc trả lại sau Kiểm kho không làm lệch phần thiếu", () => {
    const morning = mv("green", "use", 3, at("10:00"));
    const counted = [
      ...stocked(),
      morning,
      mv("green", "count", 16, at("21:00")),
    ];
    const one = [{ item_id: "green", mfg_date: MFG, qty: 1 }];
    expect(
      run([...counted, mv("green", "use", 1, at("21:30"))]).uncounted
    ).toEqual(one);
    expect(
      run([
        ...counted,
        mv("green", "void", 0, at("21:40"), { voids_id: morning.id }),
        mv("green", "use", 2, at("21:40")),
      ]).uncounted
    ).toEqual(one);
  });

  it("trả lại sau Kiểm kho rồi kiểm lại thì vẫn nhớ phần thiếu", () => {
    const morning = mv("green", "use", 1, at("10:00"));
    const list = [
      ...stocked(),
      mv("black", "use", 1, at("10:00")),
      morning,
      mv("green", "count", 17, at("21:00")),
      mv("green", "void", 0, at("21:10"), { voids_id: morning.id }),
      mv("green", "adjust", 18, at("21:10"), { expected_qty: 17 }),
      mv("green", "assign_mfg", 1, at("21:10"), {
        mfg_date: MFG,
        entered_on: DAY,
      }),
    ];
    const two = [{ item_id: "green", mfg_date: MFG, qty: 2 }];
    expect(run(list).uncounted).toEqual(two);
    expect(
      run([...list, mv("green", "count", 18, at("21:20"))]).uncounted
    ).toEqual(two);
  });

  it("đã xem và lưu Ca 3 sau Kiểm kho thì không nhắc phần thiếu nữa", () => {
    const list = [
      ...stocked(),
      mv("green", "use", 2, at("10:00")),
      mv("green", "count", 16, at("21:00")),
    ];
    expect(run(list, savedAt("20:00", line("ca3", 1))).uncounted).toEqual([
      { item_id: "green", mfg_date: MFG, qty: 1 },
    ]);
    expect(run(list, savedAt("21:10", line("ca3", 1))).uncounted).toEqual([]);
  });
});

describe("teaUsedGuess", () => {
  it("Lô đầu ngày + nhận trong ngày − Lô sau Kiểm kho", () => {
    const list = [
      receive("green", 4, at("09:00", "2026-12-20"), "2026-12-01"),
      receive("green", 6, at("10:00"), "2026-12-15"),
      mv("green", "count", 7, at("22:00")),
    ];

    expect(teaUsedGuess(list, TEA, DAY)).toEqual([
      { item_id: "green", mfg_date: "2026-12-01", qty: 3 },
    ]);
  });

  it("trừ phần Trả hàng hư, không tính vào đã dùng", () => {
    const list = [
      receive("green", 10, at("09:00", "2026-12-20"), "2026-12-01"),
      mv("green", "return_damaged", 2, at("10:00"), {
        mfg_date: "2026-12-01",
      }),
      mv("green", "count", 5, at("22:00")),
    ];

    expect(teaUsedGuess(list, TEA, DAY)).toEqual([
      { item_id: "green", mfg_date: "2026-12-01", qty: 3 },
    ]);
  });

  it("Điều chỉnh tồn kho trong ngày là sửa sổ, không tính là đã dùng", () => {
    const list = [
      receive("green", 10, at("09:00", "2026-12-20"), "2026-12-01"),
      mv("green", "adjust", 4, at("09:00")),
      mv("green", "count", 3, at("22:00")),
    ];

    expect(teaUsedGuess(list, TEA, DAY)).toEqual([
      { item_id: "green", mfg_date: "2026-12-01", qty: 1 },
    ]);
  });

  it("món chưa Kiểm kho trong ngày thì không đoán", () => {
    const list = [
      receive("green", 4, at("09:00", "2026-12-20"), "2026-12-01"),
      mv("green", "use", 1, at("10:00")),
    ];

    expect(teaUsedGuess(list, TEA, DAY)).toEqual([]);
  });
});

describe("teaRemaining", () => {
  it("Ca 3 điền sẵn phần còn lại sau Ca 1+2, không âm", () => {
    const total = [
      { item_id: "green", mfg_date: "2026-12-01", qty: 3 },
      { item_id: "green", mfg_date: "2026-12-15", qty: 2 },
    ];
    const ca12 = [
      {
        slot: "ca12" as const,
        item_id: "green",
        mfg_date: "2026-12-01",
        qty: 4,
      },
    ];

    expect(teaRemaining(total, ca12)).toEqual([
      { item_id: "green", mfg_date: "2026-12-15", qty: 1 },
    ]);
  });

  it("Ca 1+2 nhập ngày khác phần đoán vẫn được trừ khỏi tổng", () => {
    const total = [{ item_id: "green", mfg_date: "2026-12-01", qty: 3 }];
    const ca12 = [
      { slot: "ca12" as const, item_id: "green", mfg_date: null, qty: 3 },
    ];

    expect(teaRemaining(total, ca12)).toEqual([]);
  });
});

describe("teaStock", () => {
  it("Lô cũ trước, phần trống ngày gộp một, từ Lô thứ 3 xếp chung", () => {
    const list = [
      receive("green", 1, at("09:00", "2026-12-20"), "2026-12-10"),
      receive("green", 2, at("09:00", "2026-12-21"), "2026-12-01"),
      receive("green", 3, at("09:00", "2026-12-22")),
      receive("green", 4, at("09:00", "2026-12-23")),
    ];

    expect(teaStock(list, ["green", "black"])).toEqual([
      {
        item_id: "green",
        first: { mfg_date: "2026-12-01", qty: 2 },
        rest: [
          { mfg_date: "2026-12-10", qty: 1 },
          { mfg_date: null, qty: 7 },
        ],
      },
      { item_id: "black", first: null, rest: [] },
    ]);
  });
});

describe("teaDates", () => {
  it("gồm Lô đầu ngày, Lô nhận trong ngày và Lô còn lại, cũ trước, bỏ Lô không ngày", () => {
    const list = [
      receive("green", 1, at("09:00", "2026-12-20"), "2026-12-10"),
      receive("green", 1, at("09:00", "2026-12-21"), "2026-12-01"),
      mv("green", "use", 1, at("10:00")),
      receive("green", 1, at("11:00"), "2026-12-20"),
      mv("green", "use", 2, at("12:00")),
      receive("green", 1, at("13:00")),
      receive("black", 1, at("09:00"), "2026-11-11"),
    ];

    expect(teaDates(list, "green", DAY)).toEqual([
      "2026-12-01",
      "2026-12-10",
      "2026-12-20",
    ]);
    expect(teaDates(list, "milk", DAY)).toEqual([]);
  });

  it("phiếu hôm qua không gợi ý Lô sản xuất sau ngày của phiếu", () => {
    const list = [
      receive("green", 1, at("09:00", "2026-12-20"), "2026-12-10"),
      receive("green", 1, at("09:00"), DAY),
    ];

    expect(teaDates(list, "green", "2026-12-27")).toEqual(["2026-12-10"]);
    expect(teaDates(list, "green", DAY)).toEqual(["2026-12-10", DAY]);
  });
});

describe("mfgText", () => {
  it("cùng năm với phiếu thì ghi ngắn, khác năm thì ghi cả năm", () => {
    expect(mfgText("2026-12-01", DAY)).toBe("01/12");
    expect(mfgText("2025-12-31", DAY)).toBe("31/12/2025");
    expect(mfgText("2026-12-31", "2027-01-02")).toBe("31/12/2026");
  });
});

describe("teaPayload", () => {
  it("bỏ dòng 0, gộp dòng trùng món và Ngày sản xuất", () => {
    const line = (item_id: string, mfg_date: string | null, qty: number) => ({
      item_id,
      mfg_date,
      qty,
    });

    expect(
      teaPayload([
        line("green", "2026-12-01", 1),
        line("green", "2026-12-01", 2),
        line("green", null, 0),
        line("black", null, 1),
      ])
    ).toEqual([line("green", "2026-12-01", 3), line("black", null, 1)]);
  });
});

describe("undatedTeas", () => {
  it("nêu mỗi món có số mà chưa có Ngày sản xuất một lần, bỏ qua dòng 0", () => {
    const line = (item_id: string, mfg_date: string | null, qty: number) => ({
      item_id,
      mfg_date,
      qty,
    });

    expect(
      undatedTeas([
        line("green", null, 1),
        line("green", null, 2),
        line("black", "2026-12-01", 1),
        line("oolong", null, 0),
      ])
    ).toEqual(["green"]);
  });
});
