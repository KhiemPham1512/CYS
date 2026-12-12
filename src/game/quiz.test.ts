import { describe, expect, it } from "vitest";
import { STORAGE_PLACES, STORAGE_STATES } from "../catalog/storage";
import {
  POPUP_CHANCE,
  POPUP_GAP_MS,
  POPUP_MAX_PER_DAY,
  POPUP_TITLES,
  buildQuestions,
  recordPopup,
  shouldShowPopup,
  toQuizItems,
  type PopupLog,
  type QuizItem,
} from "./quiz";

// Bộ sinh số giả ngẫu nhiên LCG cố định seed để test tái lập hoàn toàn
function makeRand(seed = 123456): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
}

function makeRichItems(): QuizItem[] {
  return [
    {
      id: "i1",
      name: "Sữa A",
      storage: {
        usage: "30ml mỗi ly",
        open: { cool: "3 ngày", frozen: "14 ngày" },
        sealed: { room: "6 tháng" },
      },
    },
    {
      id: "i2",
      name: "Trà B",
      storage: {
        usage: "15g mỗi ấm",
        open: { cool: "5 ngày", room: "1 ngày" },
        sealed: { room: "12 tháng" },
      },
    },
    {
      id: "i3",
      name: "Siro C",
      storage: {
        usage: "20ml mỗi ly",
        open: { cool: "30 ngày", room: "10 ngày" },
        sealed: { room: "18 tháng" },
      },
    },
    {
      id: "i4",
      name: "Bột D",
      storage: {
        usage: "25g mỗi phần",
        open: { cool: "45 ngày", room: "15 ngày" },
        sealed: { room: "24 tháng" },
      },
    },
    {
      id: "i5",
      name: "Thạch E",
      storage: {
        usage: "40g mỗi ly",
        open: { cool: "7 ngày" },
        sealed: { cool: "9 tháng" },
      },
    },
  ];
}

describe("hằng số quiz popup", () => {
  it("đúng giới hạn, khoảng nghỉ, xác suất và danh sách tiêu đề", () => {
    expect(POPUP_MAX_PER_DAY).toBe(5);
    expect(POPUP_GAP_MS).toBe(20 * 60 * 1000);
    expect(POPUP_CHANCE).toBe(0.35);
    expect(POPUP_TITLES).toEqual([
      "Học bài nè!",
      "Bất ngờ chưa!",
      "Kiểm tra miệng!",
      "Đố vui hạn dùng",
      "Nhớ không ta?",
      "Hỏi nhanh đáp gọn",
    ]);
  });
});

describe("toQuizItems và đáp án cùng nghĩa", () => {
  it("toQuizItems bỏ món ẩn, đọc Bảo quản an toàn", () => {
    const rows = [
      {
        id: "a",
        name: "Sữa A",
        is_hidden: false,
        storage: { usage: " 1 vá ", open: { cool: 3 } },
      },
      { id: "b", name: "Trà B", is_hidden: true, storage: { usage: "2 vá" } },
    ];
    expect(toQuizItems(rows)).toEqual([
      { id: "a", name: "Sữa A", storage: { usage: "1 vá" } },
    ]);
  });

  it("'1 ngày' và '01 ngày' coi là một đáp án (không hiện hai lựa chọn cùng nghĩa)", () => {
    const items: QuizItem[] = [
      { id: "a", name: "Sữa A", storage: { open: { cool: "1 ngày" } } },
      { id: "b", name: "Trà B", storage: { open: { cool: "01 ngày" } } },
      { id: "c", name: "Siro C", storage: { open: { cool: "3 ngày" } } },
      { id: "d", name: "Bột D", storage: { open: { cool: "7 ngày" } } },
    ];
    // Khác "1 ngày" thật sự chỉ còn 3 và 7 ngày: không đủ 3 đáp án nhiễu nên bỏ câu.
    const qs = buildQuestions(items, makeRand()).filter((q) =>
      q.key.startsWith("duration:a:")
    );
    expect(qs).toHaveLength(0);
  });
});

describe("buildQuestions: món không có Bảo quản", () => {
  it("không làm đáp án nhiễu cho câu 'Món nào…' (quá dễ đoán)", () => {
    const blanks: QuizItem[] = ["Ly F", "Ống G", "Túi H"].map((name, i) => ({
      id: `x${i}`,
      name,
      storage: {},
    }));
    const qs = buildQuestions([...makeRichItems(), ...blanks], makeRand());
    for (const q of qs) {
      for (const b of blanks) expect(q.choices).not.toContain(b.name);
    }
  });

  it("câu 'Món nào…' nói 'cất ở' nơi bảo quản", () => {
    const qs = buildQuestions(makeRichItems(), makeRand());
    const which = qs.filter((q) => q.key.startsWith("which:"));
    expect(which.length).toBeGreaterThan(0);
    for (const q of which)
      expect(q.prompt).toMatch(
        /, cất ở (Nhiệt độ thường \(22°C\)|Tủ mát \(0–6°C\)|Tủ đông \(−18°C\)), dùng được /
      );
  });
});

describe("buildQuestions", () => {
  it("trả về [] khi không có dữ liệu hoặc quá ít dữ liệu để tạo 4 lựa chọn phân biệt", () => {
    expect(buildQuestions([], makeRand(1))).toEqual([]);

    const tooFew: QuizItem[] = [
      {
        id: "a",
        name: "Sữa A",
        storage: {
          usage: "10ml",
          open: { cool: "3 ngày" },
        },
      },
      {
        id: "b",
        name: "Trà B",
        storage: {
          usage: "20ml",
          open: { cool: "5 ngày" },
        },
      },
      {
        id: "c",
        name: "Siro C",
        storage: {
          usage: "  10ML ",
          open: { cool: " 3   NGÀY " },
        },
      },
    ];
    expect(buildQuestions(tooFew, makeRand(2))).toEqual([]);
  });

  it("mọi câu hỏi đều có đúng 4 lựa chọn phân biệt sau chuẩn hóa và choices[answer] là đáp án đúng", () => {
    const items = makeRichItems();
    const questions = buildQuestions(items, makeRand(42));
    expect(questions.length).toBeGreaterThan(0);

    const keys = new Set<string>();
    for (const q of questions) {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices.map(normalize)).size).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(4);
      expect(q.key.length).toBeGreaterThan(0);
      expect(keys.has(q.key)).toBe(false);
      keys.add(q.key);
    }

    const byId = new Map(items.map((x) => [x.id, x]));
    const stateLabelMap = new Map(STORAGE_STATES.map((s) => [s.key, s.label]));
    // Nơi cất luôn kèm nhiệt độ để người chơi hiểu ngay ký hiệu.
    const placeLabelMap = new Map(
      STORAGE_PLACES.map((p) => [p.key, `${p.label} (${p.temp})`])
    );

    // Kiểm tra có đủ 3 dạng câu hỏi và nội dung đáp án khớp chính xác
    let durationCount = 0;
    let whichCount = 0;
    let usageCount = 0;

    for (const q of questions) {
      if (q.key.startsWith("duration:")) {
        durationCount += 1;
        const [, itemId, state, place] = q.key.split(":");
        const item = byId.get(itemId)!;
        const cellVal =
          item.storage[state as "open" | "sealed"]?.[
            place as "room" | "cool" | "frozen"
          ];
        expect(q.prompt).toBe(
          `${item.name} · ${stateLabelMap.get(state as "open" | "sealed")} · ${placeLabelMap.get(place as "room" | "cool" | "frozen")}: dùng được bao lâu?`
        );
        expect(q.choices[q.answer]).toBe(cellVal);
      } else if (q.key.startsWith("usage:")) {
        usageCount += 1;
        const [, itemId] = q.key.split(":");
        const item = byId.get(itemId)!;
        expect(q.prompt).toBe(`Lượng dùng của ${item.name}?`);
        expect(q.choices[q.answer]).toBe(item.storage.usage);
      } else {
        whichCount += 1;
        const parts = q.key.split(":");
        const itemId = parts[1];
        const state = parts[2] as "open" | "sealed";
        const place = parts[3] as "room" | "cool" | "frozen";
        const item = byId.get(itemId)!;
        const cellVal = item.storage[state]?.[place]!;
        const stateLabel = stateLabelMap.get(state)!;
        const placeLabel = placeLabelMap.get(place)!;
        expect(q.prompt).toBe(
          `Món nào ${stateLabel.toLowerCase()}, cất ở ${placeLabel}, dùng được ${cellVal}?`
        );
        expect(q.choices[q.answer]).toBe(item.name);

        // Mọi phương án nhiễu của dạng "Món nào..." không được có cùng giá trị chuẩn hóa ở đúng ô đó
        const normCorrect = normalize(cellVal);
        for (let idx = 0; idx < q.choices.length; idx += 1) {
          if (idx === q.answer) continue;
          const distractorItem = items.find((x) => x.name === q.choices[idx])!;
          const distractorVal = distractorItem.storage[state]?.[place];
          if (distractorVal) {
            expect(normalize(distractorVal)).not.toBe(normCorrect);
          }
        }
      }
    }

    expect(durationCount).toBeGreaterThan(0);
    expect(whichCount).toBeGreaterThan(0);
    expect(usageCount).toBeGreaterThan(0);
  });

  it("bỏ qua câu hỏi dạng 'Món nào...' khi có món khác trùng giá trị (kể cả khác hoa thường/khoảng trắng) ở cùng ô", () => {
    const items: QuizItem[] = [
      { id: "i1", name: "Sữa A", storage: { open: { cool: "3 ngày" } } },
      { id: "i2", name: "Trà B", storage: { open: { cool: "  3   NGÀY " } } },
      { id: "i3", name: "Siro C", storage: { open: { cool: "5 ngày" } } },
      { id: "i4", name: "Bột D", storage: { open: { cool: "7 ngày" } } },
      { id: "i5", name: "Thạch E", storage: { open: { cool: "10 ngày" } } },
    ];

    const questions = buildQuestions(items, makeRand(99));
    const whichQuestions = questions.filter((q) =>
      q.prompt.startsWith("Món nào ")
    );

    const answers = whichQuestions.map((q) => q.choices[q.answer]);
    expect(answers).not.toContain("Sữa A");
    expect(answers).not.toContain("Trà B");
    expect(answers).toContain("Siro C");
    expect(answers).toContain("Bột D");
    expect(answers).toContain("Thạch E");
  });

  it("bỏ qua câu hỏi lượng dùng khi số giá trị lượng dùng phân biệt ít hơn 4", () => {
    const items: QuizItem[] = [
      {
        id: "i1",
        name: "Sữa A",
        storage: { usage: "20ml", open: { cool: "3 ngày" } },
      },
      {
        id: "i2",
        name: "Trà B",
        storage: { usage: "  20ML  ", open: { cool: "5 ngày" } },
      },
      {
        id: "i3",
        name: "Siro C",
        storage: { usage: "30ml", open: { cool: "7 ngày" } },
      },
      {
        id: "i4",
        name: "Bột D",
        storage: { usage: "40ml", open: { cool: "10 ngày" } },
      },
    ];

    const questions = buildQuestions(items, makeRand(7));
    expect(questions.some((q) => q.key.startsWith("usage:"))).toBe(false);
    // Dạng duration và 'Món nào...' vẫn tạo được vì có đủ 4 giá trị và 4 món khác nhau ở open.cool
    expect(questions.some((q) => q.key.startsWith("duration:"))).toBe(true);
    expect(questions.some((q) => q.prompt.startsWith("Món nào "))).toBe(true);
  });

  it("cho kết quả tái lập hoàn toàn với cùng seed rand", () => {
    const items = makeRichItems();
    const first = buildQuestions(items, makeRand(2026));
    const second = buildQuestions(items, makeRand(2026));
    expect(first).toEqual(second);
  });
});

describe("shouldShowPopup và recordPopup", () => {
  const today = "2026-12-12";
  const baseTime = 1_700_000_000_000;

  it("khi chưa có log thì chỉ phụ thuộc ngưỡng POPUP_CHANCE", () => {
    expect(shouldShowPopup(null, today, baseTime, () => 0)).toBe(true);
    expect(
      shouldShowPopup(null, today, baseTime, () => POPUP_CHANCE - 0.001)
    ).toBe(true);
    expect(shouldShowPopup(null, today, baseTime, () => POPUP_CHANCE)).toBe(
      false
    );
    expect(shouldShowPopup(null, today, baseTime, () => 0.99)).toBe(false);
  });

  it("chặn khi đã hiện đủ 5 lần trong ngày", () => {
    const log5: PopupLog = {
      day: today,
      count: POPUP_MAX_PER_DAY,
      lastAt: baseTime - POPUP_GAP_MS - 60_000,
    };
    expect(shouldShowPopup(log5, today, baseTime, () => 0)).toBe(false);

    const log4: PopupLog = {
      day: today,
      count: POPUP_MAX_PER_DAY - 1,
      lastAt: baseTime - POPUP_GAP_MS,
    };
    expect(shouldShowPopup(log4, today, baseTime, () => 0.1)).toBe(true);
  });

  it("chặn khi chưa đủ 20 phút kể từ lần hiện trước", () => {
    const log: PopupLog = {
      day: today,
      count: 1,
      lastAt: baseTime - (POPUP_GAP_MS - 1),
    };
    expect(shouldShowPopup(log, today, baseTime, () => 0)).toBe(false);

    const atExactGap: PopupLog = {
      day: today,
      count: 1,
      lastAt: baseTime - POPUP_GAP_MS,
    };
    expect(shouldShowPopup(atExactGap, today, baseTime, () => 0.2)).toBe(true);
  });

  it("sang ngày mới thì reset số lần về 0 nhưng vẫn giữ quy tắc cách 20 phút qua nửa đêm", () => {
    const yesterdayMaxed: PopupLog = {
      day: "2026-12-11",
      count: POPUP_MAX_PER_DAY,
      lastAt: baseTime - POPUP_GAP_MS,
    };
    expect(shouldShowPopup(yesterdayMaxed, today, baseTime, () => 0.1)).toBe(
      true
    );

    const acrossMidnightTooSoon: PopupLog = {
      day: "2026-12-11",
      count: 1,
      lastAt: baseTime - (POPUP_GAP_MS - 1000),
    };
    expect(
      shouldShowPopup(acrossMidnightTooSoon, today, baseTime, () => 0)
    ).toBe(false);
  });

  it("recordPopup khởi tạo mới khi log null hoặc sang ngày khác, và cộng dồn trong cùng ngày", () => {
    expect(recordPopup(null, today, 1000)).toEqual({
      day: today,
      count: 1,
      lastAt: 1000,
    });

    expect(
      recordPopup({ day: today, count: 2, lastAt: 1000 }, today, 5000)
    ).toEqual({
      day: today,
      count: 3,
      lastAt: 5000,
    });

    expect(
      recordPopup({ day: "2026-12-11", count: 5, lastAt: 1000 }, today, 5000)
    ).toEqual({
      day: today,
      count: 1,
      lastAt: 5000,
    });
  });
});
