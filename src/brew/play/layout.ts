// Chia chiều cao màn chơi (TS thuần để test): màn thấp thì thu thẻ công thức, rồi thu khách, để thanh dưới không bị cắt.
export const BAR_H = 6;
const LANE_H = 56; // làn bong bóng phía trên (nhiều ô: 2 làn theo ô chẵn/lẻ) để không che mặt khách, không mất câu
const SLOT_MAX = 130;
const SLOT_MIN = 72;
const CARD_H = 132;
const CARD_MIN = 100; // bước đang làm + bước kế, bỏ dòng vừa xong
const SCENE_WANT = 200;
const SCENE_MIN = 120; // shortcut: vùng chơi thấp dưới ~615 dp vẫn tràn, thu khay ly khi có máy như vậy

export const bandH = (w: number) => Math.round(w * 0.9); // cao dải khách 3D

export function customerSlot(width: number, slots: number, slotMax = SLOT_MAX) {
  const w = Math.floor(Math.min(slotMax, (width - 8) / Math.max(1, slots)));
  const band = LANE_H * (slots > 1 ? 2 : 1);
  return { w, band, h: band + bandH(w) + BAR_H + 6 };
}

/** `fixedH`: khay ly + thanh dưới, không co. */
export function playHeights(
  width: number,
  height: number,
  slots: number,
  easy: boolean,
  fixedH: number
) {
  const full = customerSlot(width, slots);
  const free = height - fixedH - SCENE_WANT;
  const cardH = easy ? Math.max(CARD_MIN, Math.min(CARD_H, free - full.h)) : 0;
  const over = full.h + cardH - free;
  const slotMax =
    over > 0 ? Math.max(SLOT_MIN, Math.floor(full.w - over / 0.9)) : SLOT_MAX;
  const custH = customerSlot(width, slots, slotMax).h;
  const sceneH = Math.max(SCENE_MIN, height - fixedH - custH - cardH);
  return { slotMax, custH, cardH, sceneH };
}
