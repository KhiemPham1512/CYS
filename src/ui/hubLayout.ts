// Bố cục Hub dạng quạt: các ô xếp so le hai tầng trên nút Hub, dải nối từ tâm Hub tới từng ô.
export type Pt = { x: number; y: number };
export type Ray = Pt & { len: number; angle: number };

export const HUB_ICON = 52;
// Tâm nút Hub tính từ đáy vùng app (chưa cộng inset): TabBar marginBottom 14 + cao 62 − 22
// (nút 54px, marginTop −18, canh giữa thanh). Đổi styles.bar/styles.hub ở TabBar thì sửa số này.
export const HUB_CENTER_FROM_BOTTOM = 54;

// Cụm ô ngồi ngay trên nút Hub (người dùng chốt 08/12: gần Hub, giữa các ô có khoảng trống để thấy hạt chạy).
const LIFT = 60;
const RY = 250;
const INNER = 0.62;

// Vị trí ô so với tâm Hub (y hướng lên): ô chẵn tầng ngoài, ô lẻ tầng trong, so le để không chồng.
export function fanSpots(width: number, hub: Pt, n: number): Pt[] {
  const rx = Math.min(width / 2 - HUB_ICON / 2 - 14, 160);
  const from = 165;
  const step = n > 1 ? (from - 15) / (n - 1) : 0;
  return Array.from({ length: n }, (_, i) => {
    const k = i % 2 === 0 ? 1 : INNER;
    const a = ((from - i * step) * Math.PI) / 180;
    return {
      x: hub.x + rx * k * Math.cos(a),
      y: hub.y - LIFT - RY * k * Math.sin(a),
    };
  });
}

export function rayBetween(from: Pt, to: Pt): Ray {
  return {
    x: from.x,
    y: from.y,
    len: Math.hypot(to.x - from.x, to.y - from.y) - HUB_ICON / 2,
    angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  };
}
