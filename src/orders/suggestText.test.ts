import { describe, expect, it } from "vitest";
import type { Forecast, ForecastRow } from "./suggest";
import { countWarning, restNote, suggestReason } from "./suggestText";

const row = (itemId: string, extra: Partial<ForecastRow> = {}) =>
  ({
    itemId,
    groupId: "g",
    qty: 3,
    consider: false,
    capped: false,
    limited: false,
    have: 5,
    wasted: 0,
    onHand: 5,
    incoming: 0,
    rate: 2,
    learned: 0,
    shelfDays: null,
    estimated: false,
    countedOn: "2026-12-29",
    guessed: false,
    ...extra,
  }) satisfies ForecastRow;

const plan = (rows: ForecastRow[]): Forecast => ({
  day: "2026-12-29",
  countedOn: "2026-12-29",
  ordering: true,
  nextOrder: "2026-12-29",
  rows,
  later: [],
  unknown: 0,
});

const item = (skip_count = false) => ({
  sheet: {},
  case_size: null,
  unit: "Bao",
  record_by_percent: false,
  skip_count,
});

describe("restNote: ngày không đặt thì báo kỳ tới", () => {
  const rest = (day: string) => ({ day, ordering: false, rows: [] });

  it("ngày đặt thì không báo gì", () => {
    const today = plan([]);
    expect(restNote(today, today)).toBeNull();
  });

  it("hôm nay nghỉ thì kỳ tới là mai, xem ngày kia nghỉ thì là hôm sau nữa", () => {
    const today = {
      ...plan([]),
      ordering: false,
      later: [
        { day: "2026-12-30", ordering: true, rows: [] },
        rest("2026-12-31"),
      ],
    };
    expect(restNote(today, today)).toContain("29/12 không đặt. Kỳ tới 30/12");
    expect(restNote(today, today.later[1])).toContain("Kỳ tới 01/01");
  });
});

describe("countWarning: báo khi số có thể lệch vì chưa Kiểm kho", () => {
  const items = new Map([
    ["a", item()],
    ["b", item()],
    ["c", item(true)],
  ]);
  const old = { countedOn: "2026-12-28" };

  it("đã kiểm hết thì không báo, món Không cần kiểm kho không tính", () => {
    expect(countWarning(plan([row("a"), row("c", old)]), items)).toBeNull();
  });

  it("chưa kiểm món nào thì nhắc Kiểm kho trước", () => {
    expect(countWarning(plan([row("a", old), row("c")]), items)).toMatch(
      /^Hôm nay chưa Kiểm kho/
    );
  });

  it("kiểm thiếu thì nêu số món", () => {
    expect(countWarning(plan([row("a", old), row("b")]), items)).toMatch(
      /^1 món chưa kiểm hôm nay/
    );
  });
});

describe("suggestReason", () => {
  it("chỉ nêu điều có thật", () => {
    expect(suggestReason(row("a"), item(), "2026-12-29")).toBe(
      "Còn 5 bao, dùng 2 bao mỗi ngày"
    );
  });

  it("ngày sau thì nói rõ là đoán, không nhắc chưa kiểm", () => {
    expect(
      suggestReason(
        row("a", { guessed: true, incoming: 4, countedOn: "2026-12-28" }),
        item(),
        "2026-12-29"
      )
    ).toBe("Cuối ngày đoán còn 5 bao, sẽ về 4 bao, dùng 2 bao mỗi ngày");
  });

  it("nêu hàng đang về, thói quen đặt và món chưa kiểm", () => {
    expect(
      suggestReason(
        row("a", { incoming: 4, learned: 2, countedOn: "2026-12-28" }),
        item(),
        "2026-12-29"
      )
    ).toBe(
      "Còn 5 bao, đang về 4 bao, dùng 2 bao mỗi ngày, tăng theo thói quen đặt của quán, chưa kiểm hôm nay"
    );
  });
});

it("bị cắt vì mức tối đa thì nói rõ mức, theo thùng", () => {
  const boxed = { ...item(), case_size: 20, sheet: { max_order: 40 } };
  expect(
    suggestReason(row("a", { limited: true }), boxed, "2026-12-29")
  ).toContain("tối đa 2 thùng mỗi lần đặt");
  expect(suggestReason(row("a"), boxed, "2026-12-29")).not.toContain("tối đa");
});
