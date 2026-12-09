// Một vòng hoạt cảnh gõ: gõ từng ký tự, giữ kết quả HOLD_STEPS bước, để trống PAUSE_STEPS bước rồi lặp.
export const HOLD_STEPS = 8;
export const PAUSE_STEPS = 2;

export function typingFrame(input: string, step: number) {
  const len = input.length;
  const s = step % (len + HOLD_STEPS + PAUSE_STEPS);
  if (s >= len + HOLD_STEPS) return { text: "", done: false };
  return { text: input.slice(0, s), done: s >= len };
}
