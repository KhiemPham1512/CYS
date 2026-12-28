import { formatDate } from "../stock/date";
import { round4 } from "../stock/qty";
import { sheetModelFor, sheetStrings } from "./exportSheet";
import { nameLines, textEm } from "./sheetGeometry";
import type { TeaLine, TeaQty, teaStock } from "./teaSheet";

type SheetItems = Parameters<typeof sheetModelFor>[0]["items"];

export type TeaSheetInput = {
  kind: "out" | "stock";
  branchName: string;
  branchSheet: unknown;
  items: SheetItems;
  catalog: SheetItems;
  date: string;
  lines: TeaLine[];
  stock: ReturnType<typeof teaStock>;
};

type Cell = { qty: string[]; day: string[] };
type Block = { label: string[]; cells: [Cell, Cell][] };

const cellOf = (lots: Pick<TeaQty, "mfg_date" | "qty">[]): Cell => ({
  qty: lots.map((l) => String(round4(l.qty)).replace(".", ",")),
  day: lots.map((l) => l.mfg_date?.slice(8, 10) ?? ""),
});

export function teaSheetModel(p: TeaSheetInput) {
  const printed = sheetModelFor({
    kind: "stock",
    branchName: p.branchName,
    branchSheet: p.branchSheet,
    group: { name: "Trà", name_zh: null, sheet: {} },
    items: p.items,
    catalog: p.catalog,
    qtyByItem: new Map(),
  });
  const sheet = sheetStrings(p.branchSheet, [
    "title",
    "tea_out_zh",
    "tea_stock_zh",
  ]);
  const zh = p.kind === "out" ? sheet.tea_out_zh : sheet.tea_stock_zh;
  const title = [
    `BẢNG ${p.kind === "out" ? "XUẤT" : "TỒN"} TRÀ MỖI NGÀY`,
    sheet.title ?? p.branchName.toUpperCase(),
    zh,
  ]
    .filter(Boolean)
    .join(" ");
  const day = formatDate(p.date).slice(0, 5);
  const blank = (): [Cell, Cell] => [cellOf([]), cellOf([])];

  const outBlock = (slot: TeaLine["slot"], label: string): Block => ({
    label: [day, label],
    cells: p.items.map((item) => {
      const [first, second] = p.lines.filter(
        (l) => l.slot === slot && l.item_id === item.id
      );
      return [cellOf(first ? [first] : []), cellOf(second ? [second] : [])];
    }),
  });
  const stockBlock = (): Block => ({
    label: [day],
    cells: p.items.map((item) => {
      const s = p.stock.find((x) => x.item_id === item.id);
      return [cellOf(s?.first ? [s.first] : []), cellOf(s?.rest ?? [])];
    }),
  });

  const blocks: [Block, Block] =
    p.kind === "out"
      ? [outBlock("ca12", "Ca 1+2"), outBlock("ca3", "Ca 3")]
      : [stockBlock(), { label: [], cells: p.items.map(blank) }];
  return {
    title,
    rows: printed.rows,
    categories: printed.categories,
    blocks,
  };
}

export type TeaSheet = ReturnType<typeof teaSheetModel>;

export type TeaText = {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  fs: number;
  align: "left" | "center";
  filled: boolean;
};

const HEADS = [
  ["NGÀY", "日期"],
  ["LOẠI", "類"],
  ["TÊN NGUYÊN VẬT LIỆU", "原材料名"],
  ["ĐƠN", "VỊ", "單位"],
  ["SL", "數量"],
  ["NGÀY", "SX 生產", "日期"],
  ["SL", "數量"],
  ["NGÀY", "SX 生產", "日期"],
];
const COLS = [0.09, 0.13, 0.38, 0.07, 0.075, 0.09, 0.075, 0.09];

export function teaLayout(model: TeaSheet, width: number) {
  const u = width / 100;
  const height = width * 1.414;
  const tableW = width - 8 * u;
  const xs = [4 * u];
  for (const f of COLS) xs.push(xs[xs.length - 1] + tableW * f);
  const top = 10 * u;
  const headH = 7.2 * u;
  const n = Math.max(model.rows.length, 1);
  const rowH = Math.min(6 * u, (height - top - 3 * u - 2 * headH) / (2 * n));

  const texts: TeaText[] = [];
  const rules: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    heavy: boolean;
  }[] = [];
  const heads: { x: number; y: number; w: number; h: number }[] = [];

  const put = (
    lines: string[],
    col: number,
    y: number,
    h: number,
    base: number,
    filled = false,
    align: TeaText["align"] = "center"
  ) => {
    if (!lines.some(Boolean)) return;
    const w = xs[col + 1] - xs[col];
    const longest = Math.max(...lines.map(textEm), 1);
    texts.push({
      x: xs[col],
      y,
      w,
      h,
      lines,
      fs: Math.min(base, (w - 0.8 * u) / longest, h / (lines.length * 1.2)),
      align,
      filled,
    });
  };
  const rule = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    heavy = false
  ) => rules.push({ x1, y1, x2, y2, heavy });

  texts.push({
    x: xs[0],
    y: 3 * u,
    w: tableW,
    h: 5 * u,
    lines: [model.title],
    fs: Math.min(3.6 * u, (tableW * 0.85) / textEm(model.title)),
    align: "center",
    filled: false,
  });

  const right = xs[COLS.length];
  let y = top;
  for (const block of model.blocks) {
    heads.push({ x: xs[0], y, w: tableW, h: headH });
    HEADS.forEach((lines, i) => put(lines, i, y, headH, 1.7 * u));
    rule(xs[0], y, right, y);
    rule(xs[0], y + headH, right, y + headH);
    const bodyTop = y + headH;
    const bottom = bodyTop + rowH * n;

    put(block.label, 0, bodyTop, rowH * n, 3 * u, true);
    let at = 0;
    for (const c of model.categories) {
      const words = `${c.label} ${c.labelZh}`.split(" ").filter(Boolean);
      const roomy = words.length * 2.6 * u <= c.span * rowH;
      put(
        roomy ? words : [c.label, c.labelZh].filter(Boolean),
        1,
        bodyTop + at * rowH,
        c.span * rowH,
        1.9 * u
      );
      at += c.span;
      rule(xs[1], bodyTop + at * rowH, right, bodyTop + at * rowH);
    }
    model.rows.forEach((r, i) => {
      const rowTop = bodyTop + i * rowH;
      const nameW = xs[3] - xs[2];
      const nameFs = 1.9 * u;
      put(
        nameLines(r.name, r.zh, r.note, nameFs, nameW - 0.8 * u),
        2,
        rowTop,
        rowH,
        nameFs,
        false,
        "left"
      );
      put([r.unit, r.unitZh].filter(Boolean), 3, rowTop, rowH, 1.8 * u);
      block.cells[i].forEach((cell, pair) => {
        put(cell.qty, 4 + pair * 2, rowTop, rowH, 2.8 * u, true);
        put(cell.day, 5 + pair * 2, rowTop, rowH, 2.8 * u, true);
      });
      rule(xs[2], rowTop + rowH, right, rowTop + rowH);
    });
    rule(xs[0], bottom, right, bottom);
    y = bottom;
  }
  xs.forEach((x, i) => rule(x, top, x, y, i === 0));
  rule(xs[0], top, right, top, true);

  return { width, height, heads, rules, texts };
}

export type TeaLayout = ReturnType<typeof teaLayout>;
