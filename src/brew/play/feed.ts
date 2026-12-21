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

/** Xếp bong bóng rộng `bw` lên dải [min, max]: canh giữa trên khách, đè nhau thì giữ câu mới nhất. */
export function placeBubbles(
  items: { id: string; center: number; until: number }[],
  bw: number,
  min: number,
  max: number
): { id: string; left: number }[] {
  const out: { id: string; left: number }[] = [];
  for (const b of [...items].sort((x, y) => y.until - x.until)) {
    const left = Math.max(min, Math.min(b.center - bw / 2, max - bw));
    if (out.every((o) => Math.abs(o.left - left) >= bw))
      out.push({ id: b.id, left });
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
