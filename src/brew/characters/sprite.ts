// Phần tính toán của hình khách (không vẽ), tách ra để test.
import type { Mood } from "../engine/types";
import type { HeadAnchor, PropName } from "./images";

export type StickerName =
  "anger" | "crying" | "sparkles" | "question" | "sweat";

const STICKER: Record<Mood, StickerName | null> = {
  calm: null,
  angry: "anger",
  crying: "crying",
  happy: "sparkles",
  huh: "question",
  impatient: "sweat",
};

export function stickerFor(mood: Mood): StickerName | null {
  return STICKER[mood];
}

const PROPS: PropName[] = ["purse", "money", "phone"];

/** Đồ khách cầm trên tay: đồ riêng của khách, không có thì ví/tiền/điện thoại cố định theo id. */
export function propFor(characterId: string, fixed?: PropName): PropName {
  if (fixed) return fixed;
  let h = 0;
  for (const c of characterId) h += c.charCodeAt(0);
  return PROPS[h % PROPS.length];
}

/** Khung nón (px) trong hình vuông cạnh `size`: rộng theo đỉnh đầu (giới hạn 30–50% hình), vành đè xuống đầu. */
export function hatBox(head: HeadAnchor, size: number) {
  const width = Math.min(0.5, Math.max(0.3, head.w)) * size;
  const height = width * 0.6;
  const top = Math.max(0, head.y * size - height * 0.55);
  const left = Math.min(size - width, Math.max(0, head.x * size - width / 2));
  return { left, top, width, height, tilt: head.tilt ?? 0 };
}
