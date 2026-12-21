// Bố cục Hub dạng quạt: các ô xếp so le hai tầng trên nút Hub, dải nối từ tâm Hub tới từng ô.
export type Pt = { x: number; y: number };
export type Ray = Pt & { len: number; angle: number };

export const HUB_ICON = 52;
// Tâm nút Hub tính từ đáy vùng app (chưa cộng inset): TabBar marginBottom 14 + cao 62 − 22
// (nút 54px, marginTop −18, canh giữa thanh). Đổi styles.bar/styles.hub ở TabBar thì sửa số này.
export const HUB_CENTER_FROM_BOTTOM = 54;

// Cụm ô ngồi ngay trên nút Hub (người dùng chốt 08/12: gần Hub, giữa các ô có khoảng trống để thấy hạt chạy).
// 9 ô (thêm Công thức, 22/12/2026): quạt cao hơn và tầng trong trải rộng hơn tầng ngoài, để ô và nhãn
// không chồng nhau trên màn 360–430px (đo bằng khung chữ thật trên web; 320px thì hai nhãn giữa sát nhau).
const LIFT = 50;
const RY = 330;
const INNER = 0.65;

// Góc bắt đầu của mỗi tầng, đối xứng qua trục đứng.
const OUTER_FROM = 160;
const INNER_FROM = 170;

// Vị trí ô so với tâm Hub (y hướng lên): ô chẵn tầng ngoài, ô lẻ tầng trong, so le để không chồng.
export function fanSpots(width: number, hub: Pt, n: number): Pt[] {
  const rx = Math.min(width / 2 - HUB_ICON / 2 - 14, 160);
  const ring = (count: number, from: number) => ({
    from,
    step: count > 1 ? (2 * from - 180) / (count - 1) : 0,
  });
  const outer = ring(Math.ceil(n / 2), OUTER_FROM);
  const inner = ring(Math.floor(n / 2), INNER_FROM);
  return Array.from({ length: n }, (_, i) => {
    const out = i % 2 === 0;
    const k = out ? 1 : INNER;
    const r = out ? outer : inner;
    const a = ((r.from - Math.floor(i / 2) * r.step) * Math.PI) / 180;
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
