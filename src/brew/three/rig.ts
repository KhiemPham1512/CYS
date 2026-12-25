export const ZONES = ["lanh", "da", "tra"] as const;

export const ZONE_X = [-3.6, 0, 3.6] as const;

export const COLD_ZONE = 0;
export const BENCH_ZONE = 1;
export const TEA_ZONE = 2;

export const PEARL_Z = 3.2;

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

type View = {
  camY: number;
  camZ: number;
  lookY: number;
  lookZ: number;
  halfWidth: number;
  halfHeight: number; // 0 = chỉ khớp bề ngang
  minFov: number;
  dx?: number; // lệch ngang khỏi tâm khu khi cảnh không cân hai bên
};

const DEFAULT_VIEW: View = {
  camY: CAM_Y,
  camZ: CAM_Z,
  lookY: LOOK_Y,
  lookZ: LOOK_Z_FRONT,
  halfWidth: BENCH_HALF_WIDTH,
  halfHeight: 0,
  minFov: MIN_FOV,
};

// Khu lạnh: camera ngang tầm 3 tầng kệ, khung vừa cả bề ngang (tủ + tủ đông) lẫn bề cao kệ
// (vùng cảnh có lúc chỉ ~390 × 209 px) để mỗi ô kệ ~50 px.
const COLD_VIEW: View = {
  camY: 1.55,
  camZ: 2.0,
  lookY: 1.08,
  lookZ: -0.3,
  halfWidth: 1.28,
  halfHeight: 0.64,
  minFov: 20,
};

// Khu trà: tủ mát nằm (nhìn vào qua mặt kính) + quầy nhỏ bên phải; camera gần như nhìn thẳng xuống,
// lệch trái vì tủ rộng hơn quầy phải. Khớp bề ngang (khung Dễ ~390 × 209 thì bề cao cũng vừa khít).
const TEA_VIEW: View = {
  camY: 2.9,
  camZ: 0.9,
  lookY: 0.95,
  lookZ: 0.05,
  halfWidth: 1.26,
  halfHeight: 0.68,
  minFov: 20,
  dx: -0.1,
};

const PEARL_VIEW: View = {
  camY: 2.75,
  camZ: PEARL_Z - 1.15,
  lookY: 0.95,
  lookZ: PEARL_Z - 0.02,
  halfWidth: 1.1,
  halfHeight: 0.62,
  minFov: 20,
};

// Bàn đá trong khung thấp: ngẩng camera vừa đủ để chồng ly ở kệ trên (y 1.85, z -0.55) không bị cắt đỉnh,
// mà đáy khung vẫn thấy ly đang làm.
const BENCH_TOP: readonly [y: number, z: number] = [1.85, -0.55];
const BENCH_MIN_VFOV = (41.4 * Math.PI) / 180;

export function cameraFor(
  aspect: number,
  zone: number,
  back: boolean
): CameraPose {
  const zoneIndex = clamp(Math.round(zone), 0, ZONE_X.length - 1);
  const zoneX = ZONE_X[zoneIndex] ?? 0;
  const v = back
    ? PEARL_VIEW
    : zoneIndex === COLD_ZONE
      ? COLD_VIEW
      : zoneIndex === TEA_ZONE
        ? TEA_VIEW
        : DEFAULT_VIEW;
  const { lookZ } = v;
  const x = back ? 0 : zoneX + (v.dx ?? 0);

  const dist = Math.hypot(v.camY - v.lookY, v.camZ - lookZ);
  const hfov = 2 * Math.atan(v.halfWidth / dist);
  const safeAspect = aspect > 0 ? aspect : 1;
  const bench = !back && zoneIndex === BENCH_ZONE;
  const vfov = Math.max(
    2 * Math.atan(Math.tan(hfov / 2) / safeAspect),
    2 * Math.atan(v.halfHeight / dist),
    bench ? BENCH_MIN_VFOV : 0
  );
  const topPitch = Math.atan2(v.camY - BENCH_TOP[0], v.camZ - BENCH_TOP[1]);
  const lookY = bench
    ? Math.max(
        v.lookY,
        v.camY - (v.camZ - lookZ) * Math.tan(topPitch + vfov / 2)
      )
    : v.lookY;
  const vfovDeg = (vfov * 180) / Math.PI;

  return {
    position: [x, v.camY, v.camZ],
    lookAt: [x, lookY, lookZ],
    fov: clamp(vfovDeg, v.minFov, MAX_FOV),
  };
}

/** Chiếu điểm 3D ra tọa độ pixel (gốc trên-trái) khớp góc nhìn PerspectiveCamera. */
export function projectToScreen(
  p: readonly [number, number, number],
  pose: CameraPose,
  width: number,
  height: number
): { x: number; y: number } {
  // Hệ trục camera theo lookAt: +Z hướng từ target về mắt, +X phải, +Y lên.
  const dx = pose.position[0] - pose.lookAt[0];
  const dy = pose.position[1] - pose.lookAt[1];
  const dz = pose.position[2] - pose.lookAt[2];
  const zLen = Math.hypot(dx, dy, dz) || 1;
  const zx = dx / zLen;
  const zy = dy / zLen;
  const zz = dz / zLen;

  // x = normalize(up × z) với up = (0, 1, 0) -> (zz, 0, -zx)
  const xLen = Math.hypot(zz, -zx) || 1;
  const xx = zz / xLen;
  const xy = 0;
  const xz = -zx / xLen;

  // y = z × x
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const px = p[0] - pose.position[0];
  const py = p[1] - pose.position[1];
  const pz = p[2] - pose.position[2];

  const vx = px * xx + py * xy + pz * xz;
  const vy = px * yx + py * yy + pz * yz;
  const depth = -(px * zx + py * zy + pz * zz);

  const tanHalfFov = Math.tan((pose.fov * Math.PI) / 360);
  const aspect = height > 0 ? width / height : 1;
  const ndcX = vx / (depth * tanHalfFov * aspect);
  const ndcY = vy / (depth * tanHalfFov);

  return {
    x: ((ndcX + 1) / 2) * width,
    y: ((1 - ndcY) / 2) * height,
  };
}
