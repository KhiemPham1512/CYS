import { describe, expect, it } from "vitest";
import { createGame, reduce } from "../engine/game";
import { DIFFICULTY } from "../engine/config";
import type { GameState } from "../engine/types";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { DEFAULT_LINES, LINES } from "../characters/lines";
import {
  BUBBLE_MS,
  ORDER_BUBBLE_MS,
  clampTick,
  idleHint,
  liveBubbles,
  needsRender,
  orderSpeech,
  pickLine,
  placeBubbles,
  readEvents,
} from "./feed";

const setup = (d: "de" | "vua" | "kho" = "de") => ({
  config: DIFFICULTY[d],
  recipes: FIXTURE_RECIPES,
  toppingDoses: FIXTURE_DOSES,
  characterIds: { regular: ["meo_ngo"], special: [] },
  seed: 7,
});

/** Chạy tới khi có khách đầu tiên. */
function withCustomer(): GameState {
  let s = createGame(setup());
  for (let i = 0; i < 20 && s.customers.length === 0; i++)
    s = reduce(s, { type: "tick", ms: 100 });
  return s;
}

describe("pickLine", () => {
  it("lấy thoại riêng của khách theo roll", () => {
    const own = LINES.meo_ngo.arrive;
    expect(pickLine("meo_ngo", "arrive", 0)).toBe(own[0]);
    expect(pickLine("meo_ngo", "arrive", 0.999)).toBe(own[own.length - 1]);
  });
  it("khách chưa có thoại thì dùng DEFAULT_LINES", () => {
    expect(pickLine("khong_co", "leave", 0)).toBe(DEFAULT_LINES.leave[0]);
  });
});

describe("idleHint", () => {
  it("chưa có khách: chờ; khách đang gọi: chạm khách; có tem: chạm tem rồi ly", () => {
    expect(idleHint(createGame(setup()))).toBe("Chờ khách tới…");
    const s = withCustomer();
    expect(s.customers[0].state).toBe("ordering");
    expect(idleHint(s)).toBe("Chạm vào khách để nhận đơn");
    const t = reduce(s, { type: "takeOrder", customerId: s.customers[0].id });
    expect(idleHint(t)).toBe("Chạm tem, rồi chạm ly đúng size để bắt đầu pha");
  });
});

describe("orderSpeech", () => {
  it("ghép tên món và lựa chọn thành câu nói thường", () => {
    const s = withCustomer();
    const o = s.orders[0];
    const r = FIXTURE_RECIPES.find((x) => x.id === o.recipeId)!;
    const text = orderSpeech(s, o.id);
    expect(text.startsWith(r.name)).toBe(true);
    expect(text).toContain(`size ${o.options.size}`);
    expect(text).not.toContain("·");
  });
  it("đơn không còn thì trả chuỗi rỗng", () => {
    expect(orderSpeech(withCustomer(), "khong_co")).toBe("");
  });
});

describe("readEvents", () => {
  it("khách tới: bong bóng chào + tiếng kêu của khách + sfx arrive", () => {
    const s = withCustomer();
    const f = readEvents(s, () => 0);
    const x = s.customers[0];
    expect(f.bubbles[x.id]).toEqual({
      text: LINES.meo_ngo.arrive[0],
      until: s.now + BUBBLE_MS,
    });
    expect(f.sfx).toContain("arrive");
    expect(f.sfx).toContain("meow");
    expect(f.vibrate).toBe(false);
  });

  it("nhận đơn: câu gọi món có {mon} thay bằng đơn, giữ lâu hơn", () => {
    const s0 = withCustomer();
    const x = s0.customers[0];
    const s = reduce(s0, { type: "takeOrder", customerId: x.id });
    const f = readEvents(s, () => 0);
    const line = LINES.meo_ngo.order[0];
    expect(f.bubbles[x.id].text).toBe(
      line.replace("{mon}", orderSpeech(s, x.orderId))
    );
    expect(f.bubbles[x.id].until).toBe(s.now + ORDER_BUBBLE_MS);
    expect(f.sfx).toContain("print");
  });

  it("bị trừ điểm: rung máy, rung hình, cộng dồn điểm thay đổi", () => {
    const s0 = withCustomer();
    const x = s0.customers[0];
    const s1 = reduce(s0, { type: "takeOrder", customerId: x.id });
    const o = s1.orders[0];
    const wrong = o.options.size === "M" ? "L" : "M";
    const s = reduce(s1, { type: "takeCup", size: wrong, orderId: o.id });
    const f = readEvents(s, () => 0);
    expect(f.vibrate).toBe(true);
    expect(f.shake).toBe(true);
    expect(f.delta).toBeLessThan(0);
  });

  it("xem thẻ (peek) chỉ trừ điểm, không rung", () => {
    let s = createGame(setup("vua"));
    for (let i = 0; i < 20 && s.customers.length === 0; i++)
      s = reduce(s, { type: "tick", ms: 100 });
    s = reduce(s, { type: "peek", orderId: s.orders[0].id });
    const f = readEvents(s, () => 0);
    expect(f.delta).toBe(-DIFFICULTY.vua.peekPenalty);
    expect(f.shake).toBe(false);
    expect(f.vibrate).toBe(false);
  });
});

describe("liveBubbles", () => {
  it("bỏ bong bóng đã hết giờ", () => {
    const b = { a: { text: "x", until: 100 }, b: { text: "y", until: 300 } };
    expect(liveBubbles(b, 200)).toEqual({ b: b.b });
  });
  it("không đổi gì thì giữ nguyên object (khỏi vẽ lại)", () => {
    const b = { a: { text: "x", until: 300 } };
    expect(liveBubbles(b, 200)).toBe(b);
  });
});

describe("placeBubbles", () => {
  it("canh giữa trên khách, kẹp trong hàng", () => {
    const out = placeBubbles([{ id: "a", center: 10, until: 1 }], 100, 0, 300);
    expect(out).toEqual([{ id: "a", left: 0 }]);
    const r = placeBubbles([{ id: "a", center: 290, until: 1 }], 100, 0, 300);
    expect(r).toEqual([{ id: "a", left: 200 }]);
  });
  it("hai bong bóng đè nhau thì giữ câu mới nhất", () => {
    const out = placeBubbles(
      [
        { id: "cu", center: 100, until: 1000 },
        { id: "moi", center: 150, until: 2000 },
        { id: "xa", center: 400, until: 500 },
      ],
      100,
      0,
      500
    );
    expect(out.map((b) => b.id).sort()).toEqual(["moi", "xa"]);
  });
});

describe("clampTick", () => {
  it("kẹp bước thời gian trong 0..250 ms (máy khựng không nhảy cả giây)", () => {
    expect(clampTick(-5)).toBe(0);
    expect(clampTick(100)).toBe(100);
    expect(clampTick(4000)).toBe(250);
  });
});

describe("needsRender", () => {
  it("tick trơn chỉ vẽ lại khi đồng hồ đi đủ 500 ms", () => {
    const s0 = withCustomer();
    const s1 = reduce(s0, { type: "tick", ms: 100 });
    expect(needsRender(s0, s1, s0.now)).toBe(false);
    let s = s1;
    for (let i = 0; i < 4; i++) s = reduce(s, { type: "tick", ms: 100 });
    expect(needsRender(s0, s, s0.now)).toBe(true);
  });
  it("có sự kiện hoặc khách đổi thì vẽ lại ngay", () => {
    const s0 = withCustomer();
    const x = s0.customers[0];
    const s1 = reduce(s0, { type: "takeOrder", customerId: x.id });
    expect(needsRender(s0, s1, s0.now)).toBe(true);
  });
  it("tạm dừng thì vẽ lại", () => {
    const s0 = withCustomer();
    expect(needsRender(s0, reduce(s0, { type: "pause" }), s0.now)).toBe(true);
  });
});
