import { describe, expect, it } from "vitest";
import {
  categoryOf,
  defaultAfter,
  emptyForm,
  groupCategories,
  groupLine,
  inUseSwitchValue,
  parseItemForm,
  SORT_GAP,
  placeSpots,
  prevId,
  sortOrderAfter,
  toFormValues,
  withCategory,
  type PlaceItem,
} from "./itemFormModel";
import { emptyStorageForm, MAX_STORAGE_CELL } from "./storage";

describe("parseItemForm", () => {
  it("hợp lệ đầy đủ và trim chuỗi", () => {
    const res = parseItemForm({
      name: "  Trân châu đen  ",
      name_zh: "  黑珍珠 ",
      group_id: " g1 ",
      unit: " Bao ",
      unit_zh: " 包 ",
      case_size: " 20 ",
      shelf_life: "12",
      shelf_life_unit: "month",
      shelf_life_from_receipt_days: "30",
      shelf_life_after_open: "1",
      shelf_life_after_open_unit: "day",
      track_mfg_date: true,
      track_in_use: true,
      record_by_percent: false,
      skip_count: true,
      storage: emptyStorageForm(),
      units: [],
    });
    expect(res).toEqual({
      ok: true,
      value: {
        name: "Trân châu đen",
        name_zh: "黑珍珠",
        group_id: "g1",
        unit: "Bao",
        unit_zh: "包",
        case_size: 20,
        shelf_life: 12,
        shelf_life_unit: "month",
        shelf_life_from_receipt_days: 30,
        shelf_life_after_open: 1,
        shelf_life_after_open_unit: "day",
        track_mfg_date: true,
        track_in_use: true,
        record_by_percent: false,
        skip_count: true,
        storage: {},
        units: [],
      },
    });
  });

  it("rỗng chuyển thành null, giữ đơn vị mặc định và không tự đổi track_mfg_date", () => {
    const res = parseItemForm({
      ...emptyForm("g1"),
      name: "Hồng trà",
      unit: "Bao",
      shelf_life: "24",
      track_mfg_date: false,
    });
    expect(res).toEqual({
      ok: true,
      value: {
        name: "Hồng trà",
        name_zh: null,
        group_id: "g1",
        unit: "Bao",
        unit_zh: null,
        case_size: null,
        shelf_life: 24,
        shelf_life_unit: "month",
        shelf_life_from_receipt_days: null,
        shelf_life_after_open: null,
        shelf_life_after_open_unit: "day",
        track_mfg_date: false,
        track_in_use: null,
        record_by_percent: false,
        skip_count: false,
        storage: {},
        units: [],
      },
    });
  });

  it("báo lỗi khi thiếu tên, đơn vị, nhóm", () => {
    const res = parseItemForm(emptyForm());
    expect(res).toEqual({
      ok: false,
      errors: {
        name: "Bắt buộc",
        group_id: "Bắt buộc",
        unit: "Bắt buộc",
      },
    });
  });

  it("báo lỗi khi số không phải số nguyên dương", () => {
    for (const bad of ["0", "-1", "1.5", "abc"]) {
      const res = parseItemForm({
        ...emptyForm("g1"),
        name: "Món A",
        unit: "Bao",
        case_size: bad,
        shelf_life: bad,
        shelf_life_from_receipt_days: bad,
        shelf_life_after_open: bad,
      });
      expect(res).toEqual({
        ok: false,
        errors: {
          case_size: "Số nguyên lớn hơn 0",
          shelf_life: "Số nguyên lớn hơn 0",
          shelf_life_from_receipt_days: "Số nguyên lớn hơn 0",
          shelf_life_after_open: "Số nguyên lớn hơn 0",
        },
      });
    }
  });

  it("đặt lại track_in_use về null khi xóa trắng hạn sau khui", () => {
    const res = parseItemForm({
      ...emptyForm("g1"),
      name: "Kem phô mai",
      unit: "Hộp",
      shelf_life_after_open: "   ",
      track_in_use: true,
    });
    expect(res.ok && res.value.shelf_life_after_open).toBe(null);
    expect(res.ok && res.value.track_in_use).toBe(null);
  });
});

describe("toFormValues", () => {
  it("chuyển item DB về giá trị form giữ nguyên đơn vị và skip_count", () => {
    expect(emptyForm().skip_count).toBe(false);
    expect(emptyForm().track_in_use).toBe(null);
    expect(
      toFormValues({
        sheet: {},
        storage: {},
        units: [],
        id: "1",
        branch_id: "b1",
        group_id: "g1",
        name: "Sữa tươi",
        name_zh: null,
        unit: "Bình",
        unit_zh: "瓶",
        case_size: null,
        track_mfg_date: false,
        track_in_use: null,
        shelf_life: 15,
        shelf_life_unit: "day",
        shelf_life_from_receipt_days: 14,
        shelf_life_after_open: 3,
        shelf_life_after_open_unit: "day",
        record_by_percent: true,
        skip_count: true,
        is_hidden: false,
        created_at: "",
        updated_at: "",
        sort_order: 1000,
      })
    ).toEqual({
      name: "Sữa tươi",
      name_zh: "",
      group_id: "g1",
      unit: "Bình",
      unit_zh: "瓶",
      case_size: "",
      shelf_life: "15",
      shelf_life_unit: "day",
      shelf_life_from_receipt_days: "14",
      shelf_life_after_open: "3",
      shelf_life_after_open_unit: "day",
      track_mfg_date: false,
      track_in_use: null,
      record_by_percent: true,
      skip_count: true,
      storage: emptyStorageForm(),
      units: [],
    });
  });

  it("round-trip track_in_use (null/true/false) qua toFormValues và parseItemForm", () => {
    for (const val of [null, true, false] as const) {
      const form = toFormValues({
        sheet: {},
        storage: {},
        units: [],
        id: "1",
        branch_id: "b1",
        group_id: "g1",
        name: "Siro đào",
        name_zh: null,
        unit: "Chai",
        unit_zh: null,
        case_size: null,
        track_mfg_date: false,
        track_in_use: val,
        shelf_life: null,
        shelf_life_unit: "month",
        shelf_life_from_receipt_days: null,
        shelf_life_after_open: 10,
        shelf_life_after_open_unit: "day",
        record_by_percent: false,
        skip_count: false,
        is_hidden: false,
        created_at: "",
        updated_at: "",
        sort_order: 1,
      });
      expect(form.track_in_use).toBe(val);
      const parsed = parseItemForm(form);
      expect(parsed.ok && parsed.value.track_in_use).toBe(val);
    }
  });
});

describe("bảo quản (storage) trong itemFormModel", () => {
  it("round-trip toFormValues -> parseItemForm giữ nguyên storage", () => {
    const storage = {
      usage: "30ml / ly",
      note: "Lắc đều trước khi dùng",
      open: { room: "04 giờ", cool: "03 ngày" },
      sealed: { cool: "14 ngày", frozen: "30 ngày" },
    };
    const form = toFormValues({
      sheet: {},
      storage,
      units: [],
      id: "1",
      branch_id: "b1",
      group_id: "g1",
      name: "Sữa A",
      name_zh: null,
      unit: "Hộp",
      unit_zh: null,
      case_size: null,
      track_mfg_date: false,
      track_in_use: null,
      shelf_life: 14,
      shelf_life_unit: "day",
      shelf_life_from_receipt_days: null,
      shelf_life_after_open: 3,
      shelf_life_after_open_unit: "day",
      record_by_percent: false,
      skip_count: false,
      is_hidden: false,
      created_at: "",
      updated_at: "",
      sort_order: 1,
    });
    expect(form.storage).toEqual({
      usage: "30ml / ly",
      note: "Lắc đều trước khi dùng",
      open: { room: "04 giờ", cool: "03 ngày", frozen: "" },
      sealed: { room: "", cool: "14 ngày", frozen: "30 ngày" },
    });
    const parsed = parseItemForm(form);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.storage).toEqual(storage);
    }
  });

  it("ô bảo quản quá dài báo lỗi ở errors.storage", () => {
    const res = parseItemForm({
      ...emptyForm("g1"),
      name: "Trà B",
      unit: "Túi",
      storage: {
        ...emptyStorageForm(),
        open: { room: "a".repeat(MAX_STORAGE_CELL + 1), cool: "", frozen: "" },
      },
    });
    expect(res).toEqual({
      ok: false,
      errors: { storage: "Mỗi ô tối đa 60 ký tự" },
    });
  });

  it("emptyForm khởi tạo storage rỗng và parseItemForm trả storage: {}", () => {
    const form = emptyForm("g1");
    expect(form.storage).toEqual(emptyStorageForm());
    const res = parseItemForm({
      ...form,
      name: "Sữa A",
      unit: "Hộp",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.storage).toEqual({});
    }
  });
});

describe("đơn vị khác (units) trong itemFormModel", () => {
  const makeItem = (
    units: { name: string; size: number }[]
  ): Parameters<typeof toFormValues>[0] => ({
    sheet: {},
    storage: {},
    units,
    id: "1",
    branch_id: "b1",
    group_id: "g1",
    name: "Bột trà A",
    name_zh: null,
    unit: "Bao",
    unit_zh: null,
    case_size: null,
    track_mfg_date: false,
    track_in_use: null,
    shelf_life: null,
    shelf_life_unit: "month",
    shelf_life_from_receipt_days: null,
    shelf_life_after_open: null,
    shelf_life_after_open_unit: "day",
    record_by_percent: false,
    skip_count: false,
    is_hidden: false,
    created_at: "",
    updated_at: "",
    sort_order: 1,
  });

  it("emptyForm khởi tạo units rỗng và parseItemForm trả units: []", () => {
    const form = emptyForm("g1");
    expect(form.units).toEqual([]);
    const res = parseItemForm({ ...form, name: "Trà X", unit: "Bao" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.units).toEqual([]);
    }
  });

  it("round-trip toFormValues -> parseItemForm với units và đổi dấu thập phân", () => {
    const units = [
      { name: "kg", size: 2.5 },
      { name: "cây", size: 20 },
    ];
    const form = toFormValues(makeItem(units));
    expect(form.units).toEqual([
      { name: "kg", size: "2,5" },
      { name: "cây", size: "20" },
    ]);
    const parsed = parseItemForm(form);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.units).toEqual(units);
    }
  });

  it("bỏ qua dòng trống, gộp khoảng trắng tên và nhận dấu phẩy hoặc chấm", () => {
    const res = parseItemForm({
      ...emptyForm("g1"),
      name: "Bột trà A",
      unit: "Bao",
      units: [
        { name: "   ", size: "" },
        { name: "  bịch   nhỏ ", size: " 2,5 " },
        { name: "gram", size: "12.5" },
        { name: "", size: "   " },
      ],
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.units).toEqual([
        { name: "bịch nhỏ", size: 2.5 },
        { name: "gram", size: 12.5 },
      ]);
    }
  });

  it("cho phép tối đa 3 đơn vị khác (không tính dòng trống), 4 dòng báo lỗi", () => {
    const three = [
      { name: "kg", size: "10" },
      { name: "gói", size: "20" },
      { name: "gram", size: "10000" },
    ];
    const okThree = parseItemForm({
      ...emptyForm("g1"),
      name: "Bột trà A",
      unit: "Bao",
      units: [...three, { name: " ", size: " " }],
    });
    expect(okThree.ok).toBe(true);

    const four = parseItemForm({
      ...emptyForm("g1"),
      name: "Bột trà A",
      unit: "Bao",
      units: [...three, { name: "lạng", size: "100" }],
    });
    expect(four.ok).toBe(false);
    if (!four.ok) {
      expect(four.errors.units).toBeTruthy();
    }
  });

  it("báo lỗi khi tên trống, quá 12 ký tự hoặc chứa số / + % ( )", () => {
    const okMaxLen = parseItemForm({
      ...emptyForm("g1"),
      name: "Bột trà A",
      unit: "Bao",
      units: [{ name: "  abcdefghijkl ", size: "5" }],
    });
    expect(okMaxLen.ok).toBe(true);

    const invalidNames = [
      { name: "   ", size: "5" },
      { name: "abcdefghijklm", size: "5" },
      { name: "kg2", size: "5" },
      { name: "a+b", size: "5" },
      { name: "50%", size: "5" },
      { name: "hộp(1)", size: "5" },
    ];
    for (const row of invalidNames) {
      const res = parseItemForm({
        ...emptyForm("g1"),
        name: "Bột trà A",
        unit: "Bao",
        units: [row],
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.units).toBeTruthy();
      }
    }
  });

  it("báo lỗi khi tên trùng 't', trùng đơn vị chính hoặc trùng dòng khác", () => {
    const cases: { unit: string; units: { name: string; size: string }[] }[] = [
      { unit: "Bao", units: [{ name: "t", size: "5" }] },
      { unit: "Bao", units: [{ name: "T", size: "5" }] },
      { unit: "Cây", units: [{ name: "cay", size: "5" }] },
      {
        unit: "Bao",
        units: [
          { name: "Bịch", size: "5" },
          { name: "bich", size: "10" },
        ],
      },
    ];
    for (const c of cases) {
      const res = parseItemForm({
        ...emptyForm("g1"),
        name: "Bột trà A",
        unit: c.unit,
        units: c.units,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.units).toBeTruthy();
      }
    }
  });

  it("báo lỗi khi số quy đổi trống, <= 0, > 100000 hoặc không phải số; biên 100000 hợp lệ", () => {
    const okMax = parseItemForm({
      ...emptyForm("g1"),
      name: "Bột trà A",
      unit: "Bao",
      units: [{ name: "gram", size: "100000" }],
    });
    expect(okMax.ok).toBe(true);

    for (const badSize of ["  ", "0", "-1", "abc", "100001", "1,2,3"]) {
      const res = parseItemForm({
        ...emptyForm("g1"),
        name: "Bột trà A",
        unit: "Bao",
        units: [{ name: "kg", size: badSize }],
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.units).toBeTruthy();
      }
    }
  });
});

describe("inUseSwitchValue", () => {
  it("tự động theo hạn sau khui trên form khi track_in_use là null", () => {
    const base = emptyForm("g1");
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "8",
        shelf_life_after_open_unit: "day",
      })
    ).toBe(true);
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "7",
        shelf_life_after_open_unit: "day",
      })
    ).toBe(false);
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "1",
        shelf_life_after_open_unit: "month",
      })
    ).toBe(true);
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "",
        shelf_life_after_open_unit: "month",
      })
    ).toBe(false);
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "abc",
        shelf_life_after_open_unit: "month",
      })
    ).toBe(false);
  });

  it("ghi đè tường minh khi track_in_use là true hoặc false", () => {
    const base = emptyForm("g1");
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "3",
        shelf_life_after_open_unit: "day",
        track_in_use: true,
      })
    ).toBe(true);
    expect(
      inUseSwitchValue({
        ...base,
        shelf_life_after_open: "30",
        shelf_life_after_open_unit: "day",
        track_in_use: false,
      })
    ).toBe(false);
  });
});

describe("Loại trên tờ và vị trí món", () => {
  // Tên hư cấu, không phải dữ liệu thật của quán.
  const it_ = (
    id: string,
    sort_order: number,
    category?: [string, string],
    over: Partial<PlaceItem> = {}
  ): PlaceItem => ({
    id,
    group_id: "g",
    name: `Món ${id}`,
    sort_order,
    is_hidden: false,
    sheet: category ? { category: category[0], category_zh: category[1] } : {},
    ...over,
  });
  const A: [string, string] = ["LOẠI A", "甲"];
  const B: [string, string] = ["LOẠI B", "乙"];
  const items = [
    it_("a1", 1024, A),
    it_("b1", 3072, B),
    it_("a2", 2048, A),
    it_("b2", 4096, B, { is_hidden: true }),
    it_("x", 1024, undefined, { group_id: "khac" }),
  ];

  it("categoryOf đọc loại từ dữ liệu in; thiếu tên loại thì không có", () => {
    expect(categoryOf({ category: "LOẠI A", category_zh: "甲" })).toEqual({
      label: "LOẠI A",
      zh: "甲",
    });
    expect(categoryOf({ category_zh: "甲" })).toBeNull();
    expect(categoryOf(null)).toBeNull();
  });

  it("groupCategories: các loại của Nhóm theo thứ tự trên tờ, không trùng", () => {
    expect(groupCategories(items, "g")).toEqual([
      { label: "LOẠI A", zh: "甲" },
      { label: "LOẠI B", zh: "乙" },
    ]);
    expect(groupCategories(items, "khac")).toEqual([]);
  });

  it("withCategory giữ các khóa in khác, bỏ loại khi chọn theo tên Nhóm", () => {
    const sheet = { name: "Tên in", category: "CŨ", category_zh: "舊" };
    expect(withCategory(sheet, { label: "MỚI", zh: "" })).toEqual({
      name: "Tên in",
      category: "MỚI",
    });
    expect(withCategory(sheet, null)).toEqual({ name: "Tên in" });
    expect(withCategory("lạ", { label: "MỚI", zh: "新" })).toEqual({
      category: "MỚI",
      category_zh: "新",
    });
  });

  it("groupLine: món đang hiện cùng Nhóm theo thứ tự, bỏ chính món đang sửa và món ẩn (không in trên tờ)", () => {
    expect(groupLine(items, "g", "a2").map((i) => i.id)).toEqual(["a1", "b1"]);
  });

  it("prevId: món đứng ngay trước món đang sửa; đứng đầu thì null", () => {
    expect(prevId(items, items[2])).toBe("a1");
    expect(prevId(items, items[0])).toBeNull();
  });

  it("placeSpots: trong loại đã chọn; theo Nhóm/Loại mới chỉ cuối mỗi loại để không chen vào giữa loại khác", () => {
    const line = groupLine(
      [...items, it_("n1", 5120), it_("n2", 6144)],
      "g",
      null
    );
    expect(
      placeSpots(line, { label: "LOẠI A", zh: "甲" }).map((i) => i.id)
    ).toEqual(["a1", "a2"]);
    expect(placeSpots(line, null).map((i) => i.id)).toEqual([
      "a2",
      "b1",
      "n1",
      "n2",
    ]);
  });

  it("defaultAfter: món cuối của loại đã chọn; loại mới hoặc theo Nhóm thì cuối Nhóm", () => {
    const line = groupLine(items, "g", null);
    expect(defaultAfter(line, { label: "LOẠI A", zh: "甲" })).toBe("a2");
    expect(defaultAfter(line, { label: "LOẠI MỚI", zh: "" })).toBe("b1");
    expect(defaultAfter(line, null)).toBe("b1");
    expect(defaultAfter([], null)).toBeNull();
  });

  it("sortOrderAfter: nằm giữa món đứng trước và món kế; cuối thì cách một bước; đầu Nhóm thì trước món đầu", () => {
    const line = groupLine(items, "g", null);
    expect(sortOrderAfter(line, "a1")).toBe(1536);
    expect(sortOrderAfter(line, "b1")).toBe(3072 + SORT_GAP);
    expect(sortOrderAfter(line, "đã-xóa")).toBe(3072 + SORT_GAP); // món đứng trước vừa mất: về cuối, không nhảy lên đầu
    expect(sortOrderAfter(line, null)).toBe(1024 - SORT_GAP);
    expect(sortOrderAfter([], null)).toBe(SORT_GAP);
  });

  it("sortOrderAfter: hết chỗ chen (hai số liền nhau) thì đứng cùng số món trước", () => {
    const line = [it_("p", 5), it_("q", 6)];
    expect(sortOrderAfter(line, "p")).toBe(5);
  });
});
