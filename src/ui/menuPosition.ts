export type Rect = { x: number; y: number; width: number; height: number };

// Tính tọa độ menu quanh nút mở để không tràn khỏi khung nhìn.
export function menuPosition(
  anchor: Rect,
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8
): { top: number; left: number } {
  let top = anchor.y + anchor.height + 4;
  if (top + menu.height > viewport.height - margin) {
    // Tràn đáy thì lật lên trên nút, vẫn giữ cách lề trên tối thiểu.
    top = Math.max(margin, anchor.y - menu.height - 4);
  }
  const rawLeft = anchor.x + anchor.width - menu.width;
  // Khi menu rộng hơn khung trừ hai lề, giữ sát lề trái.
  const maxLeft = Math.max(margin, viewport.width - menu.width - margin);
  const left = Math.min(Math.max(rawLeft, margin), maxLeft);
  return { top, left };
}
