// Đích của phản hồi nhấn: mờ còn 72% độ mờ gốc (nút đang mờ vì tắt vẫn giữ tỉ lệ) và thu 2%.
// Nút đã tự xoay/phóng (có transform) thì không thu, tránh đè transform của nút. Giảm chuyển động: chỉ mờ.
export const PRESSED_OPACITY = 0.72;
export const PRESSED_SCALE = 0.98;

export type PressTarget = {
  opacity: [number, number];
  scale: [number, number] | null;
};

export function pressTarget(
  style: { opacity?: unknown; transform?: unknown } | null | undefined,
  reduce: boolean
): PressTarget {
  const base = typeof style?.opacity === "number" ? style.opacity : 1;
  return {
    opacity: [base, base * PRESSED_OPACITY],
    scale: reduce || style?.transform ? null : [1, PRESSED_SCALE],
  };
}
