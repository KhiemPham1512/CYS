// Một vòng hoạt cảnh gõ: gõ từng ký tự, giữ kết quả HOLD_STEPS bước, để trống PAUSE_STEPS bước rồi lặp.
export const HOLD_STEPS = 8;
export const PAUSE_STEPS = 2;

export function typingFrame(input: string, step: number) {
  const len = input.length;
  const s = step % (len + HOLD_STEPS + PAUSE_STEPS);
  if (s >= len + HOLD_STEPS) return { text: "", done: false };
  return { text: input.slice(0, s), done: s >= len };
}

// Cử chỉ trên khung minh họa → hướng lật: vuốt ngang rõ (≥50px, ngang gấp đôi dọc) hoặc chạm (xê dịch <10px) nửa trái/phải màn.
export function flipFrom(dx: number, dy: number, x: number, width: number) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= 50 && ax >= ay * 2) return dx < 0 ? 1 : -1;
  if (ax < 10 && ay < 10) return x < width / 2 ? -1 : 1;
  return 0;
}
