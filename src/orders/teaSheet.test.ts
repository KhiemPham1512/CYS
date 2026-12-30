import { describe, expect, it } from "vitest";
import type { Movement } from "../stock/ledger";
import {
  isTea,
  mfgText,
  teaDates,
  teaOut,
  teaOutAuto,
  teaPayload,
  teaRemaining,
  teaSlot,
  teaSlotPrefill,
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

describe("teaOut", () => {
  const ca12 = {
    slot: "ca12" as const,
    item_id: "green",
    mfg_date: null,
    qty: 2,
  };
  const ca3 = { ...ca12, slot: "ca3" as const, qty: 1 };

  it("đã lưu tay cho ngày đó thì dùng số tay, nêu ca chưa nhập", () => {
    expect(teaOut([ca12], [])).toEqual({
      source: "manual",
      lines: [ca12],
      missing: ["ca3"],
    });
  });

  it("chỉ lưu tay một ca thì ca kia vẫn lấy từ Ghi dùng", () => {
    const typed = { ...ca3, qty: 5 };

    expect(teaOut([typed], [ca12, ca3])).toEqual({
      source: "manual",
      lines: [ca12, typed],
      missing: [],
    });
  });

  it("chưa lưu tay, đủ Ghi dùng trà cả hai ca thì tự động", () => {
    expect(teaOut([], [ca12, ca3])).toEqual({
      source: "auto",
      lines: [ca12, ca3],
      missing: [],
    });
  });

  it("thiếu ca nào thì phải nhập tay và nói rõ ca đó", () => {
    expect(teaOut([], [ca12])).toEqual({
      source: "missing",
      lines: [],
      missing: ["ca3"],
    });
    expect(teaOut([], []).missing).toEqual(["ca12", "ca3"]);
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

describe("teaSlotPrefill", () => {
  const green = (slot: "ca12" | "ca3", qty: number) => ({
    slot,
    item_id: "green",
    mfg_date: "2026-12-01",
    qty,
  });
  const guess = [{ item_id: "green", mfg_date: "2026-12-01", qty: 5 }];

  it("số đã lưu thắng số Ghi dùng", () => {
    expect(
      teaSlotPrefill("ca12", [green("ca12", 2)], [green("ca12", 4)], guess)
    ).toEqual([green("ca12", 2)]);
  });

  it("chưa lưu thì lấy Ghi dùng của đúng ca đó", () => {
    expect(
      teaSlotPrefill("ca3", [], [green("ca12", 4), green("ca3", 1)], guess)
    ).toEqual([green("ca3", 1)]);
  });

  it("Ca 3 không có Ghi dùng thì lấy phần còn lại sau Ca 1+2", () => {
    expect(teaSlotPrefill("ca3", [green("ca12", 2)], [], guess)).toEqual([
      { item_id: "green", mfg_date: "2026-12-01", qty: 3 },
    ]);
  });

  it("Ca 3: món có Ghi dùng lấy số đó, món không có lấy phần còn lại", () => {
    const total = [
      ...guess,
      { item_id: "black", mfg_date: "2026-12-01", qty: 4 },
    ];
    const auto = [green("ca12", 1), green("ca3", 2)];

    expect(teaSlotPrefill("ca3", [], auto, total)).toEqual([
      green("ca3", 2),
      { item_id: "black", mfg_date: "2026-12-01", qty: 4 },
    ]);
  });

  it("chưa biết Ca 1+2 thì không đổ cả ngày vào Ca 3", () => {
    expect(teaSlotPrefill("ca3", [], [], guess)).toEqual([]);
    expect(teaSlotPrefill("ca12", [], [], guess)).toEqual([]);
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
