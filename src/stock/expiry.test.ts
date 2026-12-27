import { describe, expect, it } from "vitest";
import {
  addDuration,
  autoTracksInUse,
  lastDay,
  expiredLots,
  formatDayMonth,
  formatMfg,
  expiryTabs,
  daysLabel,
  expiryTone,
  lotExpiryUnit,
  rangeText,
  inUseExpiry,
  inUseNotice,
  lotExpiry,
  tracksInUse,
  openedByCount,
  usesMfgDate,
  needsMfgDate,
  type ExpiryItem,
} from "./expiry";

const item = (
  over: Partial<ExpiryItem & { track_in_use?: boolean | null }> = {}
): ExpiryItem & { track_in_use?: boolean | null } => ({
  shelf_life: null,
  shelf_life_unit: "month",
  shelf_life_from_receipt_days: null,
  shelf_life_after_open: null,
  shelf_life_after_open_unit: "day",
  ...over,
});

describe("addDuration", () => {
  it("cộng ngày", () => {
    expect(addDuration("2026-11-28", 5, "day")).toBe("2026-12-03");
  });
  it("cộng tháng theo lịch, cuối tháng thì lấy ngày cuối của tháng đích", () => {
    expect(addDuration("2026-10-15", 6, "month")).toBe("2027-04-15");
    expect(addDuration("2026-01-31", 1, "month")).toBe("2026-02-28");
    expect(addDuration("2027-12-31", 2, "month")).toBe("2028-02-29");
  });
});

describe("lastDay: hạn tính cả ngày bắt đầu", () => {
  it("30 ngày từ 18/11 dùng được đến 17/12; từ 18/10 đến 16/11", () => {
    expect(lastDay("2026-11-18", 30, "day")).toBe("2026-12-17");
    expect(lastDay("2026-10-18", 30, "day")).toBe("2026-11-16");
  });
  it("1 ngày = chính ngày đó", () => {
    expect(lastDay("2026-11-18", 1, "day")).toBe("2026-11-18");
  });
  it("tháng tính theo lịch, giữ nguyên ngày", () => {
    expect(lastDay("2026-10-15", 6, "month")).toBe("2027-04-15");
  });
});

describe("lotExpiry", () => {
  it("Lô có Ngày sản xuất: Ngày sản xuất + Thời hạn sử dụng", () => {
    expect(
      lotExpiry({ mfgDate: "2026-10-15", qty: 1 }, item({ shelf_life: 6 }))
    ).toBe("2027-04-15");
  });
  it("Lô chưa có ngày: hạn từ ngày vào kho", () => {
    expect(
      lotExpiry(
        { mfgDate: null, qty: 1, enteredOn: "2026-11-10" },
        item({ shelf_life: 6, shelf_life_from_receipt_days: 7 })
      )
    ).toBe("2026-11-16");
  });
  it("có cả hai quy tắc: lấy ngày sớm hơn", () => {
    // Lô có ngày sản xuất + hạn 6 tháng = 2027-04-15, nhưng vào kho 11-10 + 7 ngày (tính cả ngày đầu) = 11-16 sớm hơn
    expect(
      lotExpiry(
        { mfgDate: "2026-10-15", qty: 1, enteredOn: "2026-11-10" },
        item({ shelf_life: 6, shelf_life_from_receipt_days: 7 })
      )
    ).toBe("2026-11-16");
  });
  it("món chưa có Thời hạn sử dụng: không có hạn", () => {
    expect(lotExpiry({ mfgDate: "2026-10-15", qty: 1 }, item())).toBeNull();
    expect(
      lotExpiry(
        { mfgDate: null, qty: 1, enteredOn: "2026-11-10" },
        item({ shelf_life: 6 })
      )
    ).toBeNull();
  });
});

describe("expiryTabs: Hết hạn · Gần hết · Đang dùng", () => {
  const r = (
    id: string,
    until: string | null,
    unit: "day" | "month" = "day"
  ) => ({ id, until, unit });
  const today = "2026-11-18";
  const lots = [
    r("lô còn 4 ngày", "2026-11-22"),
    r("lô hết hôm qua", "2026-11-17"),
    r("lô hạn tháng còn 7 ngày", "2026-11-25", "month"),
    r("lô hạn tháng còn 8 ngày", "2026-11-26", "month"),
  ];
  const inUse = [
    r("khui còn 3 ngày", "2026-11-21"),
    r("khui hết hôm nay", "2026-11-18"),
    r("khui còn xa", "2026-12-30"),
    r("khui không rõ hạn", null),
    r("khui quá 2 ngày", "2026-11-16"),
  ];
  const t = expiryTabs(lots, inUse, today);
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  it("Hết hạn gồm Lô và Đang dùng có hạn trước hôm nay, hạn gần nhất trước", () => {
    expect(ids(t.expired)).toEqual(["khui quá 2 ngày", "lô hết hôm qua"]);
  });
  it("Gần hết: còn 0..3 ngày, món hạn tháng còn 0..7 ngày", () => {
    expect(ids(t.soon)).toEqual([
      "khui hết hôm nay",
      "khui còn 3 ngày",
      "lô hạn tháng còn 7 ngày",
    ]);
  });
  it("Đang dùng: mọi dòng đang mở, không rõ hạn xếp cuối", () => {
    expect(ids(t.inUse)).toEqual([
      "khui quá 2 ngày",
      "khui hết hôm nay",
      "khui còn 3 ngày",
      "khui còn xa",
      "khui không rõ hạn",
    ]);
  });
});

describe("expiryTone: màu nhãn ngày", () => {
  it("quá hạn đỏ, trong mốc Gần hết vàng, còn xa không màu", () => {
    expect(expiryTone("2026-11-17", "day", "2026-11-18")).toBe("red");
    expect(expiryTone("2026-11-21", "day", "2026-11-18")).toBe("amber");
    expect(expiryTone("2026-11-22", "day", "2026-11-18")).toBe(null);
    expect(expiryTone("2026-11-25", "month", "2026-11-18")).toBe("amber");
    expect(expiryTone(null, "day", "2026-11-18")).toBe(null);
  });
});

describe("lotExpiryUnit: đơn vị của quy tắc cho ra hạn Lô", () => {
  const monthly = item({ shelf_life: 6, shelf_life_unit: "month" });
  it("hạn theo NSX + tháng thì tháng", () => {
    expect(lotExpiryUnit({ qty: 1, mfgDate: "2026-10-15" }, monthly)).toBe(
      "month"
    );
  });
  it("hạn từ ngày nhập về sớm hơn, hoặc Lô không có NSX, thì ngày", () => {
    const both = { ...monthly, shelf_life_from_receipt_days: 10 };
    expect(
      lotExpiryUnit(
        { qty: 1, mfgDate: "2026-10-15", enteredOn: "2026-11-01" },
        both
      )
    ).toBe("day");
    expect(
      lotExpiryUnit({ qty: 1, mfgDate: null, enteredOn: "2026-11-01" }, both)
    ).toBe("day");
  });
});

describe("daysLabel", () => {
  it("quá hạn, hôm nay, còn n ngày", () => {
    expect(daysLabel("2026-11-16", "2026-11-18")).toBe("Quá 2 ngày");
    expect(daysLabel("2026-11-18", "2026-11-18")).toBe("Hết hôm nay");
    expect(daysLabel("2026-11-21", "2026-11-18")).toBe("Còn 3 ngày");
  });
  it("đúng qua tháng và năm", () => {
    expect(daysLabel("2027-01-02", "2026-12-30")).toBe("Còn 3 ngày");
  });
});

describe("rangeText", () => {
  it("dd/mm → dd/mm, thêm năm cho ngày hết khi sang năm khác", () => {
    expect(rangeText("2026-12-01", "2026-12-05")).toBe("01/12 → 05/12");
    expect(rangeText("2026-10-28", "2027-04-28")).toBe("28/10 → 28/04/2027");
  });
});

describe("inUseNotice: thông báo sau Ghi dùng món Đang dùng", () => {
  it("tên món, ngày khui → ngày cuối còn dùng (tính cả ngày khui)", () => {
    expect(
      inUseNotice(
        { name: "Sữa đặc", ...item({ shelf_life_after_open: 30 }) },
        "2026-12-12"
      )
    ).toBe("Đã dùng Sữa đặc · 12/12 → 10/01/2027");
  });
  it("món không có hạn sau khui thì không báo", () => {
    expect(
      inUseNotice({ name: "Ly nhựa", ...item() }, "2026-12-12")
    ).toBeNull();
  });
});

describe("Đang dùng", () => {
  it("chỉ theo dõi khi hạn sau khui > 7 ngày (tháng luôn > 7 ngày)", () => {
    expect(tracksInUse(item())).toBe(false);
    expect(tracksInUse(item({ shelf_life_after_open: 7 }))).toBe(false);
    expect(tracksInUse(item({ shelf_life_after_open: 8 }))).toBe(true);
    expect(
      tracksInUse(
        item({ shelf_life_after_open: 1, shelf_life_after_open_unit: "month" })
      )
    ).toBe(true);
  });
  it("track_in_use ghi đè quy tắc tự động, nhưng không có hạn sau khui thì luôn tắt", () => {
    expect(autoTracksInUse(null, "day")).toBe(false);
    expect(autoTracksInUse(7, "day")).toBe(false);
    expect(autoTracksInUse(8, "day")).toBe(true);
    expect(autoTracksInUse(1, "month")).toBe(true);

    expect(
      tracksInUse(item({ shelf_life_after_open: 30, track_in_use: false }))
    ).toBe(false);
    expect(
      tracksInUse(item({ shelf_life_after_open: 7, track_in_use: true }))
    ).toBe(true);
    expect(
      tracksInUse(item({ shelf_life_after_open: null, track_in_use: true }))
    ).toBe(false);
    expect(
      tracksInUse(item({ shelf_life_after_open: 7, track_in_use: null }))
    ).toBe(false);
    expect(
      tracksInUse(item({ shelf_life_after_open: 8, track_in_use: null }))
    ).toBe(true);
  });
  it("openedByCount tôn trọng track_in_use", () => {
    const map = new Map([
      ["siro", item({ shelf_life_after_open: 30, track_in_use: false })],
      ["sua", item({ shelf_life_after_open: 7, track_in_use: true })],
    ]);
    expect(
      openedByCount(
        [
          { item_id: "siro", qty: 1, expected_qty: 2 },
          { item_id: "sua", qty: 1, expected_qty: 2 },
        ],
        map
      )
    ).toEqual(["sua"]);
  });
  it("dùng được đến = ngày khui + hạn sau khui", () => {
    expect(inUseExpiry("2026-11-18", item({ shelf_life_after_open: 30 }))).toBe(
      "2026-12-17"
    );
    expect(
      inUseExpiry(
        "2026-11-18",
        item({ shelf_life_after_open: 2, shelf_life_after_open_unit: "month" })
      )
    ).toBe("2027-01-18");
    expect(inUseExpiry("2026-11-18", item())).toBeNull();
  });
});

describe("expiredLots: Lô quá hạn của một món (để tô đỏ ở Tồn kho)", () => {
  const sixMonths = item({ shelf_life: 6 });
  it("trả các Lô có hạn trước hôm nay; hạn đúng hôm nay vẫn dùng được", () => {
    const lots = [
      { mfgDate: "2026-05-17", qty: 2 }, // hạn 2026-11-17: quá hạn
      { mfgDate: "2026-05-18", qty: 3 }, // hạn 2026-11-18: hôm nay, chưa quá
    ];
    expect(expiredLots(lots, sixMonths, "2026-11-18")).toEqual([lots[0]]);
  });
  it("món không có Thời hạn: không Lô nào quá hạn", () => {
    expect(
      expiredLots([{ mfgDate: "2020-01-01", qty: 1 }], item(), "2026-11-18")
    ).toEqual([]);
  });
});

describe("usesMfgDate: món nào có Ngày sản xuất trên giao diện", () => {
  it("món theo dõi hoặc có Thời hạn thì có; món không hạn (đóng gói) thì không", () => {
    expect(usesMfgDate({ track_mfg_date: true, shelf_life: null })).toBe(true);
    expect(usesMfgDate({ track_mfg_date: false, shelf_life: 6 })).toBe(true);
    expect(usesMfgDate({ track_mfg_date: false, shelf_life: null })).toBe(
      false
    );
  });
});

describe("formatMfg: Ngày sản xuất viết tắt, chỉ thêm năm khi hạn sang năm khác", () => {
  it("ngày/tháng, bỏ năm", () => {
    expect(formatDayMonth("2026-10-28")).toBe("28/10");
    expect(
      formatMfg("2026-10-28", item({ shelf_life: 2, shelf_life_unit: "month" }))
    ).toBe("28/10");
    expect(formatMfg("2026-10-28", item())).toBe("28/10"); // món chưa có hạn
  });
  it("món hạn dài sang năm sau thì giữ năm", () => {
    expect(
      formatMfg(
        "2026-10-28",
        item({ shelf_life: 12, shelf_life_unit: "month" })
      )
    ).toBe("28/10/2026");
    expect(
      formatMfg(
        "2026-02-01",
        item({ shelf_life: 12, shelf_life_unit: "month" })
      )
    ).toBe("01/02/2026");
    expect(
      formatMfg("2026-10-28", item({ shelf_life: 5, shelf_life_unit: "month" }))
    ).toBe("28/10/2026"); // hạn 28/03/2027
  });
});

describe("openedByCount", () => {
  const tracked = { id: "nho", ...item({ shelf_life_after_open: 30 }) };
  const plain = { id: "da", ...item() };
  const items = new Map([tracked, plain].map((i) => [i.id, i]));

  it("Kiểm kho ít hơn sổ: món theo dõi vào Đang dùng", () => {
    expect(
      openedByCount(
        [
          { item_id: "nho", qty: 1, expected_qty: 2 },
          { item_id: "da", qty: 0, expected_qty: 5 },
        ],
        items
      )
    ).toEqual(["nho"]);
  });
  it("đếm bằng hoặc nhiều hơn sổ thì không", () => {
    expect(
      openedByCount(
        [
          { item_id: "nho", qty: 2, expected_qty: 2 },
          { item_id: "nho", qty: 3, expected_qty: 2 },
        ],
        items
      )
    ).toEqual([]);
  });
  it("món không còn trong Danh mục thì bỏ", () => {
    expect(
      openedByCount([{ item_id: "x", qty: 0, expected_qty: 1 }], items)
    ).toEqual([]);
  });
});

describe("needsMfgDate: món nào bắt buộc Ngày sản xuất khi nhận", () => {
  const needs = (
    track_mfg_date: boolean,
    shelf_life: number | null,
    shelf_life_unit: "day" | "month"
  ) => needsMfgDate({ track_mfg_date, shelf_life, shelf_life_unit });

  it("món theo dõi, hoặc hạn tính theo ngày (dù chưa bật theo dõi)", () => {
    expect(needs(true, null, "month")).toBe(true);
    expect(needs(false, 15, "day")).toBe(true);
  });

  it("món hạn theo tháng hoặc không có hạn thì không bắt", () => {
    expect(needs(false, 6, "month")).toBe(false);
    expect(needs(false, null, "day")).toBe(false);
  });
});
