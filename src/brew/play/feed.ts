// Phần thuần của màn chơi (không React): đọc state.events sau mỗi action thành âm thanh, rung,
// bong bóng thoại; quyết định khi nào cần vẽ lại để tick 100 ms không bắt vẽ lại cả màn mỗi lần.
import { describeOptions } from "../../recipes/resolve";
import { DEFAULT_LINES, LINES } from "../characters/lines";
import { ROSTER } from "../characters/roster";
import type { GameState, SfxName, Situation } from "../engine/types";

export type Bubble = { text: string; until: number }; // until: giờ trong ca (ms), tạm dừng thì bong bóng đứng lại
export type Bubbles = Record<string, Bubble>; // theo customerId

export const BUBBLE_MS = 3_500;
export const ORDER_BUBBLE_MS = 6_000; // câu gọi món giữ lâu hơn để kịp đọc
export const RENDER_EVERY_MS = 500; // đồng hồ, thanh kiên nhẫn: 2 lần/giây là đủ

export function pickLine(
  characterId: string,
  situation: Situation,
  roll: number
): string {
  const lines = (LINES[characterId] ?? DEFAULT_LINES)[situation];
  return lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))];
}

/** Đơn theo cách khách nói, vd. "Trà Mây Thử size L, 50% đường, ít đá, thêm Hạt é". */
export function orderSpeech(s: GameState, orderId: string): string {
  const o = s.orders.find((x) => x.id === orderId);
  const r = o && s.recipes?.find((x) => x.id === o.recipeId);
  if (!o || !r) return "";
  const parts = describeOptions(o.options, r)
    .split(" · ")
    .map((p) =>
      p.startsWith("+ ")
        ? `thêm ${p.slice(2)}`
        : p[0].toLowerCase() + p.slice(1)
    );
  return `${r.name} ${parts.join(", ")}`;
}

export type Feed = {
  sfx: SfxName[];
  vibrate: boolean;
  shake: boolean; // rung hình khi sai (spec §5.5)
  delta: number; // điểm thay đổi do action này
  bubbles: Bubbles; // bong bóng mới
};

export function readEvents(s: GameState, roll: () => number): Feed {
  const f: Feed = {
    sfx: [],
    vibrate: false,
    shake: false,
    delta: 0,
    bubbles: {},
  };
  for (const e of s.events) {
    switch (e.type) {
      case "sfx":
        f.sfx.push(e.name);
        break;
      case "vibrate":
        f.vibrate = true;
        f.shake = true;
        break;
      case "score":
        f.delta += e.points;
        break;
      case "penalty":
        f.delta -= e.points;
        break;
      case "say": {
        const x = s.customers.find((c) => c.id === e.customerId);
        if (!x) break;
        let text = pickLine(x.characterId, e.situation, roll());
        if (e.situation === "order")
          text = text.replace("{mon}", orderSpeech(s, x.orderId));
        const ms = e.situation === "order" ? ORDER_BUBBLE_MS : BUBBLE_MS;
        f.bubbles[x.id] = { text, until: s.now + ms };
        const voice = ROSTER.find((c) => c.id === x.characterId)?.voice;
        if (voice) f.sfx.push(voice);
        break;
      }
    }
  }
  return f;
}

/** Bỏ bong bóng hết giờ; không bỏ gì thì trả lại đúng object cũ. */
export function liveBubbles(b: Bubbles, now: number): Bubbles {
  const keys = Object.keys(b);
  const live = keys.filter((k) => b[k].until > now);
  if (live.length === keys.length) return b;
  return Object.fromEntries(live.map((k) => [k, b[k]]));
}

const BUBBLE_GAP = 4;

/**
 * Xếp bong bóng lên dải [min, max] không bỏ câu nào: khách ô `slot` nói ở làn `slot % lanes`;
 * mỗi làn chia đều bề ngang nếu đông (bong bóng hẹp lại, chữ xuống dòng), canh gần khách nhất có thể.
 */
export function placeBubbles(
  items: { id: string; center: number; slot: number }[],
  bw: number,
  min: number,
  max: number,
  lanes = 1
): { id: string; left: number; width: number; lane: number }[] {
  const out: { id: string; left: number; width: number; lane: number }[] = [];
  for (let lane = 0; lane < lanes; lane++) {
    const row = items
      .filter((b) => b.slot % lanes === lane)
      .sort((x, y) => x.center - y.center);
    if (!row.length) continue;
    const w = Math.min(bw, (max - min + BUBBLE_GAP) / row.length - BUBBLE_GAP);
    const lefts = row.map((b) => b.center - w / 2);
    // Đẩy sang phải cho khỏi đè/tràn trái, rồi đẩy về trái cho khỏi tràn phải (tổng bề rộng luôn vừa).
    for (let i = 0; i < lefts.length; i++)
      lefts[i] = Math.max(lefts[i], i ? lefts[i - 1] + w + BUBBLE_GAP : min);
    for (let i = lefts.length - 1; i >= 0; i--)
      lefts[i] = Math.min(
        lefts[i],
        i < lefts.length - 1 ? lefts[i + 1] - w - BUBBLE_GAP : max - w
      );
    row.forEach((b, i) =>
      out.push({ id: b.id, left: lefts[i], width: w, lane })
    );
  }
  return out;
}

/** Bước thời gian của một tick: máy khựng (ra nền, GC) không làm ca nhảy cả giây. */
/** Dòng nhắc ở chỗ thẻ công thức (độ khó Dễ) khi chưa có ly đang làm: bước kế người chơi cần làm. */
export function idleHint(s: GameState): string {
  if (s.orders.some((o) => o.labelPrinted && !o.cupId))
    return "Chạm tem, rồi chạm ly đúng size để bắt đầu pha";
  if (s.customers.some((c) => c.state === "ordering"))
    return "Chạm vào khách để nhận đơn";
  return "Chờ khách tới…";
}

export const clampTick = (ms: number) => Math.min(250, Math.max(0, ms));

const sameItems = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** Có cần vẽ lại sau action không. Reducer giữ nguyên object phần tử không đổi nên so từng phần tử. */
export function needsRender(
  prev: GameState,
  next: GameState,
  renderedAt: number
): boolean {
  return (
    next.events.length > 0 ||
    next.paused !== prev.paused ||
    next.over !== prev.over ||
    next.selectedCupId !== prev.selectedCupId ||
    !sameItems(next.customers, prev.customers) ||
    !sameItems(next.orders, prev.orders) ||
    !sameItems(next.cups, prev.cups) ||
    !sameItems(Object.keys(next.openDoors), Object.keys(prev.openDoors)) ||
    next.now - renderedAt >= RENDER_EVERY_MS
  );
}
