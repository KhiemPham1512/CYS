export const ZONES = ["lanh", "da", "tra"] as const;

export const ZONE_X = [-3.6, 0, 3.6] as const;

export const BENCH_ZONE = 1;

export type CameraPose = {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
};

const TAP_MAX_PX = 10;
const SWIPE_MIN_DX = 16;
const SWIPE_MIN_RATIO = 1.5;

const CAM_Y = 2.2; // màn dọc: nhìn chếch xuống để Bàn đá chiếm nhiều chiều cao
const CAM_Z = 1.5;
const LOOK_Y = 0.95;
const LOOK_Z_FRONT = 0;
const LOOK_Z_BACK = 3.2;

// Nửa bề rộng Bàn đá cần lọt khung ngang (2.6 m + chừa mép trước quầy gần camera nên trông rộng hơn)
const BENCH_HALF_WIDTH = 1.5;
const MIN_FOV = 40;
const MAX_FOV = 80;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function isTap(dx: number, dy: number): boolean {
  return Math.abs(dx) <= TAP_MAX_PX && Math.abs(dy) <= TAP_MAX_PX;
}

export function isSwipe(dx: number, dy: number): boolean {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  // Yêu cầu vuốt ngang rõ rệt để tránh nhầm với thao tác chạm hoặc cuộn dọc
  return absX >= SWIPE_MIN_DX && absX >= SWIPE_MIN_RATIO * absY;
}

/** Kéo lên rõ rệt: ở Bàn đá thì quay lưng sang bàn trân châu. */
export function isSwipeUp(dx: number, dy: number): boolean {
  return -dy >= SWIPE_MIN_DX && -dy >= SWIPE_MIN_RATIO * Math.abs(dx);
}

/** Kéo xuống rõ rệt: ở bàn trân châu thì quay lại quầy. */
export const isSwipeDown = (dx: number, dy: number) => isSwipeUp(dx, -dy);

export function nextZone(i: number, dx: number): number {
  const step = dx < 0 ? 1 : dx > 0 ? -1 : 0;
  return clamp(i + step, 0, ZONES.length - 1);
}

export function cameraFor(
  aspect: number,
  zone: number,
  back: boolean
): CameraPose {
  const zoneIndex = clamp(Math.round(zone), 0, ZONE_X.length - 1);
  const x = ZONE_X[zoneIndex] ?? 0;
  const lookZ = back ? LOOK_Z_BACK : LOOK_Z_FRONT;

  const dist = Math.hypot(CAM_Y - LOOK_Y, CAM_Z - lookZ);
  const hfov = 2 * Math.atan(BENCH_HALF_WIDTH / dist);
  const safeAspect = aspect > 0 ? aspect : 1;
  const vfovDeg =
    (2 * Math.atan(Math.tan(hfov / 2) / safeAspect) * 180) / Math.PI;

  return {
    position: [x, CAM_Y, CAM_Z],
    lookAt: [x, LOOK_Y, lookZ],
    fov: clamp(vfovDeg, MIN_FOV, MAX_FOV),
  };
}
