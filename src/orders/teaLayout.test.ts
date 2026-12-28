import { describe, expect, it } from "vitest";
import { drawTeaSheet, type Ctx } from "./sheetCanvas";
import { teaLayout, teaSheetModel, type TeaSheetInput } from "./teaLayout";

const item = (id: string, name: string, category: string) => ({
  id,
  name,
  unit: "Bao",
  name_zh: "（茶）",
  unit_zh: null,
  sheet: { tea: true, category, category_zh: "茶" },
});

const input: TeaSheetInput = {
  kind: "out",
  branchName: "Quán mẫu",
  branchSheet: { title: "QM01", tea_out_zh: "出茶", tea_stock_zh: "庫存" },
  items: [
    item("green", "Trà xanh", "CÓ ĐƯỜNG"),
    item("black", "Hồng trà", "KHÔNG ĐƯỜNG"),
  ],
  catalog: [{ ...item("x", "Khác", ""), unit_zh: "包" }],
  date: "28/12/2026",
  lines: [
    { slot: "ca12", item_id: "green", mfg_date: "2026-12-05", qty: 2.5 },
    { slot: "ca12", item_id: "green", mfg_date: "2026-12-23", qty: 1 },
    { slot: "ca3", item_id: "black", mfg_date: null, qty: 4 },
  ],
  stock: [],
};

describe("teaSheetModel: Phiếu xuất trà", () => {
  const model = teaSheetModel(input);

  it("tiêu đề theo quán, đơn vị có chữ Trung tra từ Danh mục", () => {
    expect(model.title).toBe("BẢNG XUẤT TRÀ MỖI NGÀY QM01 出茶");
    expect(model.rows.map((r) => [r.name, r.unit, r.unitZh])).toEqual([
      ["Trà xanh", "Bao", "包"],
      ["Hồng trà", "Bao", "包"],
    ]);
    expect(model.categories.map((c) => [c.label, c.span])).toEqual([
      ["CÓ ĐƯỜNG", 1],
      ["KHÔNG ĐƯỜNG", 1],
    ]);
  });

  it("khối trên Ca 1+2, khối dưới Ca 3; mỗi Ngày sản xuất một cặp ô", () => {
    const [upper, lower] = model.blocks;
    expect(upper.label).toEqual(["28/12", "Ca 1+2"]);
    expect(lower.label).toEqual(["28/12", "Ca 3"]);
    expect(upper.cells).toEqual([
      [
        { qty: ["2,5"], day: ["05"] },
        { qty: ["1"], day: ["23"] },
      ],
      [
        { qty: [], day: [] },
        { qty: [], day: [] },
      ],
    ]);
    expect(lower.cells[1][0]).toEqual({ qty: ["4"], day: [""] });
  });
});

describe("teaSheetModel: Phiếu tồn trà", () => {
  it("điền khối trên, từ Lô thứ 3 xếp chung cặp ô thứ hai, khối dưới trống", () => {
    const model = teaSheetModel({
      ...input,
      kind: "stock",
      lines: [],
      stock: [
        {
          item_id: "green",
          first: { mfg_date: "2026-12-01", qty: 6 },
          rest: [
            { mfg_date: "2026-12-10", qty: 1 },
            { mfg_date: null, qty: 2 },
          ],
        },
        { item_id: "black", first: null, rest: [] },
      ],
    });

    expect(model.title).toBe("BẢNG TỒN TRÀ MỖI NGÀY QM01 庫存");
    expect(model.blocks[0].label).toEqual(["28/12"]);
    expect(model.blocks[0].cells[0]).toEqual([
      { qty: ["6"], day: ["01"] },
      { qty: ["1", "2"], day: ["10", ""] },
    ]);
    expect(model.blocks[1]).toEqual({
      label: [],
      cells: [
        [
          { qty: [], day: [] },
          { qty: [], day: [] },
        ],
        [
          { qty: [], day: [] },
          { qty: [], day: [] },
        ],
      ],
    });
  });
});

describe("teaLayout", () => {
  it("mọi nét và chữ nằm trong tờ, kể cả 10 món", () => {
    const items = Array.from({ length: 10 }, (_, i) =>
      item(`t${i}`, `Trà Ô Long Bạch Đào ( không đường ) ${i}`, "CÓ ĐƯỜNG")
    );
    const layout = teaLayout(teaSheetModel({ ...input, items }), 1240);

    expect(layout.height).toBeCloseTo(1240 * 1.414);
    for (const t of layout.texts) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.w).toBeLessThanOrEqual(layout.width + 0.01);
      expect(t.y + t.h).toBeLessThanOrEqual(layout.height + 0.01);
      expect(t.lines.length * t.fs * 1.2).toBeLessThanOrEqual(t.h + 0.01);
    }
    for (const r of layout.rules)
      expect(r.y2).toBeLessThanOrEqual(layout.height);
  });

  it("LOẠI chỉ có một dòng món thì không tách từng chữ", () => {
    const items = [item("cafe", "Cafe", "NƯỚC PHA CHẾ")];
    const many = Array.from({ length: 9 }, (_, i) =>
      item(`t${i}`, "Trà", "CÓ ĐƯỜNG")
    );
    const layout = teaLayout(
      teaSheetModel({ ...input, items: [...many, ...items] }),
      1240
    );

    expect(
      layout.texts.some((t) => t.lines.join("|") === "NƯỚC PHA CHẾ|茶")
    ).toBe(true);
    expect(layout.texts.some((t) => t.lines.join("|") === "CÓ|ĐƯỜNG|茶")).toBe(
      true
    );
  });

  it("số điền tay in màu xanh, chữ in sẵn màu đen", () => {
    const layout = teaLayout(teaSheetModel(input), 1240);
    const find = (s: string) => layout.texts.find((t) => t.lines.includes(s));

    expect(find("2,5")?.filled).toBe(true);
    expect(find("STT")).toBeUndefined();
    expect(find("NGÀY")?.filled).toBe(false);
  });
});

describe("drawTeaSheet: ảnh trên web", () => {
  it("vẽ đủ mọi chữ của bố cục, không tràn khỏi ô", () => {
    const drawn: { text: string; max?: number }[] = [];
    const ctx = {
      fillRect: () => {},
      fillText: (text: string, _x: number, _y: number, max?: number) =>
        drawn.push({ text, max }),
      measureText: () => ({ width: 0 }),
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
    } as unknown as Ctx;
    const layout = teaLayout(teaSheetModel(input), 1240);

    drawTeaSheet(ctx, layout);

    expect(drawn.map((d) => d.text)).toEqual(
      layout.texts.flatMap((t) => t.lines)
    );
    expect(drawn.every((d) => (d.max ?? 0) > 0)).toBe(true);
  });
});
