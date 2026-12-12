import { describe, expect, it } from "vitest";
import type { Json } from "../lib/database.types";
import {
  MAX_STORAGE_CELL,
  MAX_STORAGE_TEXT,
  STORAGE_PLACES,
  STORAGE_STATES,
  emptyStorageForm,
  hasStorage,
  parseStorageForm,
  readStorage,
  sameStorage,
  toStorageForm,
  type ItemStorage,
  type StorageForm,
} from "./storage";

describe("hằng số bảo quản", () => {
  it("đủ 3 nơi bảo quản và 2 trạng thái theo đúng nhãn chuẩn", () => {
    expect(STORAGE_PLACES).toEqual([
      { key: "room", label: "Nhiệt độ thường", temp: "22°C" },
      { key: "cool", label: "Tủ mát", temp: "0–6°C" },
      { key: "frozen", label: "Tủ đông", temp: "−18°C" },
    ]);
    expect(STORAGE_STATES).toEqual([
      { key: "open", label: "Đã khui" },
      { key: "sealed", label: "Chưa khui" },
    ]);
    expect(MAX_STORAGE_CELL).toBe(60);
    expect(MAX_STORAGE_TEXT).toBe(300);
  });
});

describe("readStorage", () => {
  it("trả về {} khi dữ liệu không phải object (null, undefined, số, chuỗi, mảng)", () => {
    expect(readStorage(null)).toEqual({});
    expect(readStorage(undefined)).toEqual({});
    expect(readStorage(123)).toEqual({});
    expect(readStorage("tủ mát")).toEqual({});
    expect(readStorage(true)).toEqual({});
    expect(readStorage([])).toEqual({});
    expect(readStorage(["3 ngày", { usage: "20ml" }])).toEqual({});
  });

  it("chỉ giữ key hợp lệ, giá trị chuỗi đã trim, bỏ chuỗi rỗng và bỏ open/sealed rỗng", () => {
    const raw = {
      usage: "  20ml / ly  ",
      note: "   ",
      extra: "lạ",
      open: {
        room: " 2 ngày ",
        cool: "",
        frozen: 30,
        other: "bỏ",
      },
      sealed: {
        cool: "   ",
        frozen: null,
      },
    } as unknown as Json;

    expect(readStorage(raw)).toEqual({
      usage: "20ml / ly",
      open: { room: "2 ngày" },
    });
  });

  it("bỏ qua usage, note, open, sealed nếu sai kiểu dữ liệu", () => {
    const raw = {
      usage: 50,
      note: ["ghi chú"],
      open: "3 ngày",
      sealed: ["6 tháng"],
    } as unknown as Json;

    expect(readStorage(raw)).toEqual({});
  });

  it("giữ đủ dữ liệu hợp lệ khi mọi trường đều đúng", () => {
    const raw: Json = {
      usage: " 15g ",
      note: " Đậy kín nắp ",
      open: {
        room: " 1 ngày ",
        cool: " 06 ngày kể từ ngày khui ",
        frozen: " 1 tháng ",
      },
      sealed: {
        room: " 3 tháng ",
        cool: " 6 tháng ",
        frozen: " 12 tháng ",
      },
    };

    expect(readStorage(raw)).toEqual({
      usage: "15g",
      note: "Đậy kín nắp",
      open: {
        room: "1 ngày",
        cool: "06 ngày kể từ ngày khui",
        frozen: "1 tháng",
      },
      sealed: {
        room: "3 tháng",
        cool: "6 tháng",
        frozen: "12 tháng",
      },
    });
  });
});

describe("hasStorage", () => {
  it("false khi không có trường nào, true khi có ít nhất 1 giá trị", () => {
    expect(hasStorage({})).toBe(false);
    expect(hasStorage({ open: {}, sealed: {} })).toBe(false);
    expect(hasStorage({ usage: "10g" })).toBe(true);
    expect(hasStorage({ note: "Tránh ánh nắng" })).toBe(true);
    expect(hasStorage({ open: { cool: "3 ngày" } })).toBe(true);
    expect(hasStorage({ sealed: { frozen: "6 tháng" } })).toBe(true);
  });
});

describe("emptyStorageForm và toStorageForm", () => {
  it("emptyStorageForm khởi tạo đủ ô với chuỗi rỗng", () => {
    expect(emptyStorageForm()).toEqual({
      usage: "",
      note: "",
      open: { room: "", cool: "", frozen: "" },
      sealed: { room: "", cool: "", frozen: "" },
    });
  });

  it("toStorageForm điền chuỗi rỗng cho mọi ô bị thiếu", () => {
    const s: ItemStorage = {
      usage: "30ml",
      open: { cool: "5 ngày" },
      sealed: { room: "6 tháng" },
    };
    expect(toStorageForm(s)).toEqual({
      usage: "30ml",
      note: "",
      open: { room: "", cool: "5 ngày", frozen: "" },
      sealed: { room: "6 tháng", cool: "", frozen: "" },
    });
    expect(toStorageForm({})).toEqual(emptyStorageForm());
  });
});

describe("parseStorageForm", () => {
  const formWith = (over: Partial<StorageForm> = {}): StorageForm => ({
    ...emptyStorageForm(),
    ...over,
  });

  it("trả về {} khi mọi ô đều rỗng hoặc chỉ toàn khoảng trắng", () => {
    expect(
      parseStorageForm({
        usage: "   \t ",
        note: "\n ",
        open: { room: " ", cool: "", frozen: "  " },
        sealed: { room: "", cool: " ", frozen: "" },
      })
    ).toEqual({ ok: true, value: {} });
  });

  it("trim và gộp nhiều khoảng trắng liên tiếp thành một dấu cách, bỏ key rỗng", () => {
    const parsed = parseStorageForm(
      formWith({
        usage: "  20ml   mỗi\t\tly  ",
        note: "  Lắc   đều\n  trước   khi   dùng  ",
        open: {
          room: "   ",
          cool: "  06   ngày   kể từ   ngày sản xuất ",
          frozen: "",
        },
        sealed: {
          room: " 3   tháng ",
          cool: "",
          frozen: "",
        },
      })
    );

    expect(parsed).toEqual({
      ok: true,
      value: {
        usage: "20ml mỗi ly",
        note: "Lắc đều trước khi dùng",
        open: { cool: "06 ngày kể từ ngày sản xuất" },
        sealed: { room: "3 tháng" },
      },
    });
  });

  it("chặn ô quá 60 ký tự sau chuẩn hóa, cho phép đúng 60 ký tự", () => {
    const exact60 = "a".repeat(MAX_STORAGE_CELL);
    const over60 = "a".repeat(MAX_STORAGE_CELL + 1);
    const paddedTo60 = `  ${"a".repeat(30)}   ${"b".repeat(29)}  `;

    expect(
      parseStorageForm(
        formWith({ open: { room: exact60, cool: paddedTo60, frozen: "" } })
      )
    ).toEqual({
      ok: true,
      value: {
        open: {
          room: exact60,
          cool: `${"a".repeat(30)} ${"b".repeat(29)}`,
        },
      },
    });

    expect(
      parseStorageForm(
        formWith({ open: { room: "", cool: over60, frozen: "" } })
      )
    ).toEqual({
      ok: false,
      error: "Mỗi ô tối đa 60 ký tự",
    });

    expect(
      parseStorageForm(
        formWith({ sealed: { room: "", cool: "", frozen: over60 } })
      )
    ).toEqual({
      ok: false,
      error: "Mỗi ô tối đa 60 ký tự",
    });
  });

  it("chặn lượng dùng và ghi chú quá 300 ký tự, cho phép đúng 300 ký tự", () => {
    const exact300 = "x".repeat(MAX_STORAGE_TEXT);
    const over300 = "x".repeat(MAX_STORAGE_TEXT + 1);

    expect(
      parseStorageForm(formWith({ usage: exact300, note: exact300 }))
    ).toEqual({
      ok: true,
      value: { usage: exact300, note: exact300 },
    });

    expect(parseStorageForm(formWith({ usage: over300 }))).toEqual({
      ok: false,
      error: "Lượng dùng, ghi chú tối đa 300 ký tự",
    });

    expect(parseStorageForm(formWith({ note: over300 }))).toEqual({
      ok: false,
      error: "Lượng dùng, ghi chú tối đa 300 ký tự",
    });
  });
});

describe("sameStorage", () => {
  it("không phụ thuộc thứ tự key ở mọi cấp", () => {
    const a: ItemStorage = {
      usage: "15g",
      note: "Giữ khô ráo",
      open: { frozen: "1 tháng", room: "2 ngày", cool: "7 ngày" },
      sealed: { cool: "6 tháng", room: "3 tháng" },
    };
    const b: ItemStorage = {
      sealed: { room: "3 tháng", cool: "6 tháng" },
      note: "Giữ khô ráo",
      open: { cool: "7 ngày", frozen: "1 tháng", room: "2 ngày" },
      usage: "15g",
    };

    expect(sameStorage(a, b)).toBe(true);
    expect(sameStorage({}, {})).toBe(true);
  });

  it("phát hiện khác biệt ở bất kỳ trường hoặc ô nào", () => {
    const base: ItemStorage = {
      usage: "15g",
      open: { cool: "7 ngày" },
      sealed: { room: "3 tháng" },
    };

    expect(sameStorage(base, { ...base, usage: "20g" })).toBe(false);
    expect(sameStorage(base, { ...base, note: "Đậy kín" })).toBe(false);
    expect(sameStorage(base, { ...base, open: { cool: "5 ngày" } })).toBe(
      false
    );
    expect(sameStorage(base, { ...base, open: { room: "7 ngày" } })).toBe(
      false
    );
    expect(
      sameStorage(base, {
        ...base,
        sealed: { room: "3 tháng", cool: "6 tháng" },
      })
    ).toBe(false);
  });
});
