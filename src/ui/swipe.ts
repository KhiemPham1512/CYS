const DISTANCE = 80; // px
const VELOCITY = 0.5; // px/ms, hất nhanh thì không cần kéo xa

// Thả tay sau khi vuốt ngang: 1 = bay sang phải, -1 = sang trái, 0 = về chỗ cũ.
export function swipeDismiss(dx: number, vx: number): -1 | 0 | 1 {
  if (Math.abs(dx) >= DISTANCE || Math.abs(vx) >= VELOCITY)
    return (dx || vx) > 0 ? 1 : -1;
  return 0;
}
