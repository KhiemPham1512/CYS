import { describe, expect, it } from "vitest";
import {
  type ExtraUnit,
  formatInputQty,
  formatItemQty,
  formatQty,
  formatSheetQty,
  formatStockQty,
  OPEN_CASE_SIZE,
  parseAdjust,
  parseQty,
  qtyFeedback,
  qtyOptsOf,
  readUnits,
  unitHint,
  unitKey,
} from "./qty";

describe("parseQty", () => {
  it("đọc các ví dụ hợp lệ trong đặc tả", () => {
    expect(parseQty("1T+3", { caseSize: 12, byPercent: false })).toEqual({
      ok: true,
      value: 15,
    });
    expect(parseQty("1t + 3", { caseSize: 12, byPercent: false })).toEqual({
      ok: true,
      value: 15,
    });
    expect(parseQty("0,5", { caseSize: null, byPercent: false })).toEqual({
      ok: true,
      value: 0.5,
    });
    expect(parseQty("95%", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 0.95,
    });
    expect(parseQty("2+95%", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 2.95,
    });
    // Viết như tờ giấy: "N(k:P%)" = N hộp, trong đó k hộp còn P%, còn lại nguyên; bỏ "k:" thì k = 1.
    // "1(90%)" = 0,9; "2(1:90%)" = "2(90%)" = 1,9; "3(2:50%)" = 1 + 2×0,5 = 2.
    expect(parseQty("2(1:90%)", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 1.9,
    });
    expect(parseQty("3(2:50%)", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 2,
    });
    expect(parseQty("2(3:90%)", { caseSize: null, byPercent: true })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
    // Phần trăm còn lại không quá 100.
    expect(parseQty("1(150%)", { caseSize: null, byPercent: true })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
    expect(parseQty("1(100%)", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 1,
    });
    expect(parseQty("1(90%)", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 0.9,
    });
    expect(parseQty("2(90%)", { caseSize: null, byPercent: true })).toEqual({
      ok: true,
      value: 1.9,
    });
    expect(parseQty("1(90%)", { caseSize: null, byPercent: false })).toEqual({
      ok: false,
      error: "Chỉ món Ghi theo % mới gõ được %",
    });
    expect(parseQty("0(90%)", { caseSize: null, byPercent: true })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
    expect(parseQty("0", { caseSize: 12, byPercent: false })).toEqual({
      ok: true,
      value: 0,
    });
  });

  it("làm tròn 4 chữ số thập phân", () => {
    expect(parseQty("0.1 + 0.2", { caseSize: null, byPercent: false })).toEqual(
      {
        ok: true,
        value: 0.3,
      }
    );
  });

  it("trả lỗi đúng cho các trường hợp không hợp lệ", () => {
    expect(parseQty("", { caseSize: 12, byPercent: false })).toEqual({
      ok: false,
      error: "Chưa nhập",
    });
    expect(parseQty("   ", { caseSize: 12, byPercent: false })).toEqual({
      ok: false,
      error: "Chưa nhập",
    });
    expect(parseQty("1T", { caseSize: null, byPercent: false })).toEqual({
      ok: false,
      error: "Món này chưa có Quy cách thùng",
    });
    expect(parseQty("95%", { caseSize: null, byPercent: false })).toEqual({
      ok: false,
      error: "Chỉ món Ghi theo % mới gõ được %",
    });
    expect(parseQty("1+", { caseSize: 12, byPercent: false })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
    expect(parseQty("abc", { caseSize: 12, byPercent: false })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
    expect(parseQty("-2", { caseSize: 12, byPercent: false })).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
  });
});

describe("formatQty", () => {
  it("định dạng đúng các ví dụ trong đặc tả", () => {
    expect(formatQty(15, { caseSize: 12, unit: "Hộp", byPercent: false })).toBe(
      "1 thùng 3 hộp"
    );
    expect(formatQty(24, { caseSize: 12, unit: "Hộp", byPercent: false })).toBe(
      "2 thùng"
    );
    expect(
      formatQty(0.5, { caseSize: 12, unit: "Hộp", byPercent: false })
    ).toBe("0,5 hộp");
    expect(formatQty(3, { caseSize: 12, unit: "Hộp", byPercent: false })).toBe(
      "3 hộp"
    );
    expect(
      formatQty(2.95, { caseSize: null, unit: "Hộp", byPercent: true })
    ).toBe("3(1:95%)");
    expect(
      formatQty(0.95, { caseSize: null, unit: "Hộp", byPercent: true })
    ).toBe("1(95%)");
    expect(formatQty(0, { caseSize: 12, unit: "Hộp", byPercent: false })).toBe(
      "0 hộp"
    );
    expect(
      formatQty(15, { caseSize: null, unit: "Hộp", byPercent: false })
    ).toBe("15 hộp");
  });

  it("splitCases = false luôn in đơn vị lẻ, không gộp lên thùng", () => {
    expect(
      formatQty(6, {
        caseSize: 6,
        unit: "Bình",
        byPercent: false,
        splitCases: false,
      })
    ).toBe("6 bình");
    expect(
      formatQty(516, {
        caseSize: 500,
        unit: "Ly",
        byPercent: false,
        splitCases: false,
      })
    ).toBe("516 ly");
  });

  it("món đơn vị là thùng (1 thùng = 1 thùng): in số thập phân, không lặp 'thùng thùng'", () => {
    const o = { caseSize: 1, unit: "Thùng", byPercent: false };
    expect(formatQty(1.5, o)).toBe("1,5 thùng");
    expect(formatQty(2, o)).toBe("2 thùng");
    expect(formatQty(0.5, o)).toBe("0,5 thùng");
    // Đơn vị là thùng mà Quy cách thùng khác 1 cũng không tách "thùng" + phần dư cùng tên.
    expect(formatQty(15, { ...o, caseSize: 12 })).toBe("15 thùng");
    // Quy cách 1 với đơn vị khác: 1 thùng = 1 đơn vị, tách ra chỉ thừa chữ.
    expect(formatQty(2.5, { ...o, unit: "Hộp" })).toBe("2,5 hộp");
  });

  it("khứ hồi parseQty(formatQty(x)) với món có caseSize cho các giá trị nguyên", () => {
    const caseSize = 12;
    const toInput = (formatted: string): string =>
      formatted
        .replace(/\s*thùng\s*/g, "T+")
        .replace(/\s*hộp/g, "")
        .replace(/\+$/, "");

    for (const x of [0, 1, 5, 12, 15, 24, 37]) {
      const formatted = formatQty(x, {
        caseSize,
        unit: "Hộp",
        byPercent: false,
      });
      const parsed = parseQty(toInput(formatted), {
        caseSize,
        byPercent: false,
      });
      expect(parsed).toEqual({ ok: true, value: x });
    }
  });
});

describe("parseAdjust", () => {
  const box = { caseSize: 12, byPercent: false };

  it("số không dấu = Tồn kho thực tế mới", () => {
    expect(parseAdjust("15", 19, box)).toEqual({ ok: true, value: 15 });
    expect(parseAdjust("1T+3", 0, box)).toEqual({ ok: true, value: 15 });
  });

  it("+ / - cộng trừ vào số hiện có", () => {
    expect(parseAdjust("+1", 19, box)).toEqual({ ok: true, value: 20 });
    expect(parseAdjust("-1", 19, box)).toEqual({ ok: true, value: 18 });
    expect(parseAdjust("−1T", 19, box)).toEqual({ ok: true, value: 7 });
    expect(parseAdjust("+1T+2", 3, box)).toEqual({ ok: true, value: 17 });
    expect(parseAdjust("-50%", 2, { caseSize: null, byPercent: true })).toEqual(
      { ok: true, value: 1.5 }
    );
  });

  it("trừ quá số đang có thì báo lỗi", () => {
    expect(parseAdjust("-20", 19, box)).toEqual({
      ok: false,
      error: "Không đủ để trừ",
    });
  });

  it("lỗi cú pháp giữ thông báo của parseQty", () => {
    expect(parseAdjust("+", 19, box).ok).toBe(false);
    expect(parseAdjust("-abc", 19, box)).toEqual({
      ok: false,
      error: "Số lượng không hợp lệ",
    });
  });
});

describe("formatSheetQty (số viết kiểu tờ giấy)", () => {
  const box = { caseSize: 12, byPercent: false };

  it("thùng + lẻ: 1T+3, tròn thùng: 2T, nhỏ hơn thùng: số thường", () => {
    expect(formatSheetQty(15, box)).toBe("1T+3");
    expect(formatSheetQty(24, box)).toBe("2T");
    expect(formatSheetQty(7, box)).toBe("7");
  });

  it("món không có Quy cách thùng: số thường, dấu phẩy thập phân", () => {
    expect(formatSheetQty(40, { caseSize: null, byPercent: false })).toBe("40");
    expect(formatSheetQty(0.5, { caseSize: null, byPercent: false })).toBe(
      "0,5"
    );
  });

  it("Ghi theo %: phần lẻ viết bằng %", () => {
    // Có hộp nguyên + 1 hộp lẻ: "N(1:P%)" (N hộp, 1 hộp còn P%): 1,9 → "2(1:90%)", 2,95 → "3(1:95%)".
    expect(formatSheetQty(1.9, { caseSize: null, byPercent: true })).toBe(
      "2(1:90%)"
    );
    expect(formatSheetQty(2.95, { caseSize: null, byPercent: true })).toBe(
      "3(1:95%)"
    );
    expect(
      parseQty(formatSheetQty(1.9, { caseSize: null, byPercent: true }), {
        caseSize: null,
        byPercent: true,
      })
    ).toEqual({ ok: true, value: 1.9 });
    // Chưa đủ 1 hộp: viết như tờ giấy "1(95%)" (1 hộp còn 95%); khứ hồi với parseQty.
    expect(formatSheetQty(0.95, { caseSize: null, byPercent: true })).toBe(
      "1(95%)"
    );
    expect(
      parseQty(formatSheetQty(0.9, { caseSize: null, byPercent: true }), {
        caseSize: null,
        byPercent: true,
      })
    ).toEqual({ ok: true, value: 0.9 });
  });

  it("khứ hồi với parseQty", () => {
    for (const q of [15, 24, 7, 1]) {
      const r = parseQty(formatSheetQty(q, box), box);
      expect(r).toEqual({ ok: true, value: q });
    }
  });
});

describe("formatItemQty", () => {
  it("in theo quy cách của món", () => {
    expect(
      formatItemQty(
        { case_size: 12, unit: "Hộp", record_by_percent: false },
        15
      )
    ).toBe("1 thùng 3 hộp");
  });
  it("món chưa tải thì in số trần", () => {
    expect(formatItemQty(undefined, 3)).toBe("3 ");
  });
});

describe("formatStockQty", () => {
  const item = { case_size: 20, unit: "Cây", record_by_percent: false };

  it("giữ cách viết thùng/lẻ như lúc người dùng nhập khi tổng khớp", () => {
    expect(formatStockQty(item, 23, "1T+3")).toBe("1 thùng 3 cây");
    expect(formatStockQty(item, 40, "2T")).toBe("2 thùng");
    expect(formatStockQty(item, 23, "23")).toBe("23 cây");
    expect(
      formatStockQty(
        { case_size: 6, unit: "Bình", record_by_percent: false },
        6,
        "6"
      )
    ).toBe("6 bình");
    expect(
      formatStockQty(
        { case_size: 6, unit: "Bình", record_by_percent: false },
        6,
        "1T"
      )
    ).toBe("1 thùng");
  });

  it("khi số tồn đã đổi hoặc không có qtyText thì hiện đơn vị lẻ", () => {
    expect(formatStockQty(item, 22, "1T+3")).toBe("22 cây");
    expect(formatStockQty(item, 40, null)).toBe("40 cây");
    expect(formatStockQty(item, 40)).toBe("40 cây");
  });

  it("hỗ trợ món Ghi theo % và món chưa tải", () => {
    const pctItem = { case_size: null, unit: "Hộp", record_by_percent: true };
    expect(formatStockQty(pctItem, 0.9, "1(90%)")).toBe("1(90%)");
    expect(formatStockQty(undefined, 3, "3")).toBe("3 ");
  });
});

describe("thùng chưa rõ quy cách (OPEN_CASE_SIZE): thùng và bịch đếm riêng", () => {
  const bag = {
    case_size: OPEN_CASE_SIZE,
    unit: "Bịch",
    record_by_percent: false,
  };
  const opts = { caseSize: OPEN_CASE_SIZE, unit: "Bịch", byPercent: false };

  it("nhập 1T, 28 hoặc 1T+28 đều đọc được", () => {
    expect(parseQty("1T", opts)).toEqual({ ok: true, value: OPEN_CASE_SIZE });
    expect(parseQty("28", opts)).toEqual({ ok: true, value: 28 });
    expect(parseQty("1T+28", opts)).toEqual({
      ok: true,
      value: OPEN_CASE_SIZE + 28,
    });
  });

  it("số bịch từ 1000 trở lên bị chặn (dùng T cho thùng), món thường không bị", () => {
    expect(parseQty("1500", opts).ok).toBe(false);
    expect(parseQty("999", opts)).toEqual({ ok: true, value: 999 });
    expect(parseQty("1T+1500", opts).ok).toBe(false);
    expect(parseQty("1500", { caseSize: 12, byPercent: false })).toEqual({
      ok: true,
      value: 1500,
    });
  });

  it("hiện thùng và bịch riêng, kể cả ở màn kho tắt gộp thùng", () => {
    expect(formatQty(OPEN_CASE_SIZE, { ...opts, splitCases: false })).toBe(
      "1 thùng"
    );
    expect(formatQty(OPEN_CASE_SIZE + 28, { ...opts, splitCases: false })).toBe(
      "1 thùng 28 bịch"
    );
    expect(
      formatQty(2 * OPEN_CASE_SIZE + 5, { ...opts, splitCases: false })
    ).toBe("2 thùng 5 bịch");
    expect(formatQty(28, { ...opts, splitCases: false })).toBe("28 bịch");
    expect(formatItemQty(bag, OPEN_CASE_SIZE + 28)).toBe("1 thùng 28 bịch");
  });

  it("tồn kho: số đã đổi do Ghi dùng vẫn tách thùng và bịch", () => {
    expect(formatStockQty(bag, OPEN_CASE_SIZE + 23, "1T+28")).toBe(
      "1 thùng 23 bịch"
    );
    expect(formatStockQty(bag, OPEN_CASE_SIZE + 28, "1T+28")).toBe(
      "1 thùng 28 bịch"
    );
  });

  it("tờ giấy viết như mẫu: 1T+28", () => {
    expect(
      formatSheetQty(OPEN_CASE_SIZE + 28, {
        caseSize: OPEN_CASE_SIZE,
        byPercent: false,
      })
    ).toBe("1T+28");
  });

  it("món thường vẫn không gộp thùng ở màn kho", () => {
    expect(
      formatQty(6, {
        caseSize: 6,
        unit: "Bình",
        byPercent: false,
        splitCases: false,
      })
    ).toBe("6 bình");
  });
});

describe("Đơn vị phụ (units)", () => {
  const kgUnits: ExtraUnit[] = [{ name: "kg", size: 10 }];
  const stickUnits: ExtraUnit[] = [{ name: "Cây", size: 20 }];

  it("unitKey chuẩn hóa hoa thường, dấu tiếng Việt, đ và khoảng trắng", () => {
    expect(unitKey("Cây")).toBe("cay");
    expect(unitKey(" KG ")).toBe("kg");
    expect(unitKey("Đĩa  nhỏ")).toBe("dia nho");
    expect(unitKey("  hộp   lớn  ")).toBe("hop lon");
  });

  it("readUnits lọc bỏ dữ liệu sai kiểu và giữ tối đa 3 đơn vị", () => {
    expect(readUnits(null)).toEqual([]);
    expect(readUnits(undefined)).toEqual([]);
    expect(readUnits({})).toEqual([]);
    expect(readUnits("kg")).toEqual([]);
    expect(readUnits([])).toEqual([]);

    expect(
      readUnits([
        null,
        "kg",
        { name: "", size: 10 },
        { name: "   ", size: 5 },
        { name: 123, size: 10 },
        { name: "kg", size: 0 },
        { name: "kg", size: -2 },
        { name: "kg", size: Number.NaN },
        { name: "kg", size: Number.POSITIVE_INFINITY },
        { name: "kg", size: "10" },
        { name: "  kg ", size: 10 },
      ])
    ).toEqual([{ name: "kg", size: 10 }]);

    expect(
      readUnits([
        { name: "a", size: 1 },
        { name: "b", size: 2 },
        { name: "c", size: 3 },
        { name: "d", size: 4 },
      ])
    ).toEqual([
      { name: "a", size: 1 },
      { name: "b", size: 2 },
      { name: "c", size: 3 },
    ]);
  });

  it("qtyOptsOf chuyển thông tin món thành ParseQtyOptions", () => {
    expect(qtyOptsOf(undefined)).toEqual({
      caseSize: null,
      byPercent: false,
      units: [],
    });
    expect(
      qtyOptsOf({
        case_size: 12,
        record_by_percent: false,
        units: [
          { name: "kg", size: 10 },
          { name: "", size: 5 },
        ],
      })
    ).toEqual({
      caseSize: 12,
      byPercent: false,
      units: [{ name: "kg", size: 10 }],
    });
    expect(qtyOptsOf({ case_size: null, record_by_percent: true })).toEqual({
      caseSize: null,
      byPercent: true,
      units: [],
    });
  });

  it("parseQty quy đổi đơn vị phụ và báo lỗi khi đơn vị không khớp", () => {
    const bagOpts = { caseSize: null, byPercent: false, units: kgUnits };
    expect(parseQty("2,5kg", bagOpts)).toEqual({ ok: true, value: 0.25 });
    expect(parseQty("2.5 KG", bagOpts)).toEqual({ ok: true, value: 0.25 });
    expect(parseQty("1+5kg", bagOpts)).toEqual({ ok: true, value: 1.5 });

    const packOpts = { caseSize: 1, byPercent: false, units: stickUnits };
    expect(parseQty("1T+4 cây", packOpts)).toEqual({ ok: true, value: 1.2 });
    expect(parseQty("4 cay", packOpts)).toEqual({ ok: true, value: 0.2 });
    expect(parseQty("3 hop", packOpts)).toEqual({
      ok: false,
      error: 'Món này không có đơn vị "hop"',
    });

    // T vẫn giữ nghĩa thùng; kết quả làm tròn 4 chữ số thập phân.
    expect(
      parseQty("1T", { caseSize: 10, byPercent: false, units: kgUnits })
    ).toEqual({ ok: true, value: 10 });
    expect(
      parseQty("1g", {
        caseSize: null,
        byPercent: false,
        units: [{ name: "g", size: 3 }],
      })
    ).toEqual({ ok: true, value: 0.3333 });

    // parseAdjust truyền opts xuống parseQty nên +/- cũng hỗ trợ đơn vị phụ.
    expect(parseAdjust("+5kg", 1, bagOpts)).toEqual({ ok: true, value: 1.5 });
    expect(parseAdjust("-5kg", 1, bagOpts)).toEqual({ ok: true, value: 0.5 });
  });

  it("formatQty và formatItemQty tách phần lẻ theo đơn vị phụ đầu tiên", () => {
    expect(
      formatQty(0.25, {
        caseSize: null,
        unit: "Bao",
        byPercent: false,
        units: kgUnits,
      })
    ).toBe("2,5 kg");
    expect(
      formatQty(1.25, {
        caseSize: null,
        unit: "Bao",
        byPercent: false,
        units: kgUnits,
      })
    ).toBe("1 bao 2,5 kg");
    expect(
      formatQty(0.2, {
        caseSize: 1,
        unit: "Thùng",
        byPercent: false,
        units: stickUnits,
      })
    ).toBe("4 cây");
    expect(
      formatQty(3, {
        caseSize: null,
        unit: "Bao",
        byPercent: false,
        units: kgUnits,
      })
    ).toBe("3 bao");
    expect(
      formatQty(12.5, {
        caseSize: 10,
        unit: "Bao",
        byPercent: false,
        units: kgUnits,
      })
    ).toBe("1 thùng 2 bao 5 kg");
    expect(
      formatItemQty(
        {
          case_size: null,
          unit: "Bao",
          record_by_percent: false,
          units: kgUnits,
        },
        1.25
      )
    ).toBe("1 bao 2,5 kg");
  });

  it("formatStockQty giữ được cách viết đơn vị phụ trong qtyText", () => {
    const pack = {
      case_size: 1,
      unit: "Thùng",
      record_by_percent: false,
      units: stickUnits,
    };
    expect(formatStockQty(pack, 0.2, "4 cây")).toBe("4 cây");
    expect(formatStockQty(pack, 1.2, "1T+4 cây")).toBe("1 thùng 4 cây");

    const bag = {
      case_size: null,
      unit: "Bao",
      record_by_percent: false,
      units: kgUnits,
    };
    expect(formatStockQty(bag, 1.25, "1+2,5kg")).toBe("1 bao 2,5 kg");
  });

  it("món không có đơn vị phụ định dạng giống hệt trước đây", () => {
    expect(
      formatQty(0.25, { caseSize: null, unit: "Bao", byPercent: false })
    ).toBe("0,25 bao");
    expect(
      formatQty(1.25, {
        caseSize: null,
        unit: "Bao",
        byPercent: false,
        units: [],
      })
    ).toBe("1,25 bao");
    expect(
      formatQty(12.5, {
        caseSize: 10,
        unit: "Bao",
        byPercent: false,
        units: [],
      })
    ).toBe("1 thùng 2,5 bao");
    expect(
      formatItemQty(
        { case_size: null, unit: "Bao", record_by_percent: false, units: [] },
        1.25
      )
    ).toBe("1,25 bao");
    expect(
      formatStockQty(
        { case_size: null, unit: "Bao", record_by_percent: false, units: [] },
        1.25,
        "1,25"
      )
    ).toBe("1,25 bao");
  });

  it("unitHint trả về chuỗi gợi ý hoặc null khi không có đơn vị phụ", () => {
    expect(unitHint(undefined)).toBeNull();
    expect(unitHint({ unit: "Bao" })).toBeNull();
    expect(unitHint({ unit: "Bao", units: [] })).toBeNull();
    expect(
      unitHint({ unit: "Bao", units: [{ name: "", size: 10 }] })
    ).toBeNull();
    expect(unitHint({ unit: "Bao", units: [{ name: "kg", size: 10 }] })).toBe(
      "Gõ kèm đơn vị: kg (1 bao = 10 kg)"
    );
    expect(
      unitHint({
        unit: "Bao",
        units: [
          { name: "kg", size: 2.5 },
          { name: "lạng", size: 25 },
        ],
      })
    ).toBe("Gõ kèm đơn vị: kg (1 bao = 2,5 kg), lạng (1 bao = 25 lạng)");
  });
});

describe("formatInputQty", () => {
  it("điền sẵn theo đơn vị phụ khi có phần lẻ và khứ hồi chính xác", () => {
    const opts = {
      caseSize: null,
      byPercent: false,
      units: [{ name: "kg", size: 5 }],
    };
    const cases: Array<[number, string]> = [
      [0.1, "0,5kg"],
      [1.4, "1+2kg"],
      [1, "1"],
      [0, "0"],
    ];
    for (const [qty, expected] of cases) {
      const formatted = formatInputQty(qty, opts);
      expect(formatted).toBe(expected);
      expect(parseQty(formatted, opts)).toEqual({ ok: true, value: qty });
    }
  });

  it("lùi về formatSheetQty nếu làm tròn đơn vị phụ làm lệch giá trị gốc", () => {
    const opts = {
      caseSize: null,
      byPercent: false,
      units: [{ name: "kg", size: 10 }],
    };
    expect(formatInputQty(0.6667, opts)).toBe(formatSheetQty(0.6667, opts));
  });

  it("hỗ trợ món không có đơn vị phụ, món có quy cách thùng và món ghi theo %", () => {
    const noUnitsOpts = { caseSize: null, byPercent: false };
    const noUnitsFormatted = formatInputQty(0.5, noUnitsOpts);
    expect(noUnitsFormatted).toBe("0,5");
    expect(parseQty(noUnitsFormatted, noUnitsOpts)).toEqual({
      ok: true,
      value: 0.5,
    });

    const casedOpts = {
      caseSize: 12,
      byPercent: false,
      units: [{ name: "cây", size: 100 }],
    };
    const casedFormatted = formatInputQty(13.5, casedOpts);
    expect(casedFormatted).toBe("1T+1+50cây");
    expect(parseQty(casedFormatted, casedOpts)).toEqual({
      ok: true,
      value: 13.5,
    });

    const pctOpts = {
      caseSize: null,
      byPercent: true,
      units: [{ name: "kg", size: 5 }],
    };
    const pctFormatted = formatInputQty(0.9, pctOpts);
    expect(pctFormatted).toBe(formatSheetQty(0.9, pctOpts));
    expect(parseQty(pctFormatted, pctOpts)).toEqual({ ok: true, value: 0.9 });
  });
});

describe("qtyFeedback", () => {
  const item = {
    case_size: null,
    unit: "Bao",
    record_by_percent: false,
    units: [{ name: "kg", size: 10 }],
  };

  it("trả preview khi hợp lệ và trả lỗi khi nhập sai đơn vị", () => {
    expect(qtyFeedback(item, "2,5kg")).toEqual({
      error: null,
      preview: "= 2,5 kg",
    });
    expect(qtyFeedback(item, "3 cay")).toEqual({
      error: 'Món này không có đơn vị "cay"',
      preview: null,
    });
  });

  it("trả null cả hai trường khi ô trống hoặc chưa có món", () => {
    expect(qtyFeedback(item, "")).toEqual({ error: null, preview: null });
    expect(qtyFeedback(item, "   ")).toEqual({ error: null, preview: null });
    expect(qtyFeedback(undefined, "2,5kg")).toEqual({
      error: null,
      preview: null,
    });
  });
});
