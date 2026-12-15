// Ảnh Bàn giao ca: phần logic thuần (không gọi mạng/thiết bị) để test được.
export const SHIFT_IMAGE_BUCKET = "shift-images";
export const IMAGE_DAYS = 7;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // bằng file_size_limit của bucket
const MAX_SIDE = 1280;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ImageFormat = "jpg" | "gif";

export const imageExpired = (at: string, nowIso: string): boolean =>
  Date.parse(nowIso) - Date.parse(at) > IMAGE_DAYS * DAY_MS;

// File trong thư mục quán đã quá IMAGE_DAYS ngày → đường dẫn đầy đủ để xóa qua Storage API.
export function expiredNames(
  branchId: string,
  files: { name: string; created_at: string | null }[],
  nowIso: string
): string[] {
  return files
    .filter((f) => f.created_at && imageExpired(f.created_at, nowIso))
    .map((f) => `${branchId}/${f.name}`);
}

// GIF (sticker) giữ nguyên file để còn chuyển động; ảnh khác thu nhỏ, đổi sang JPEG.
export function imageFormat(
  mime: string | null | undefined,
  uri: string
): ImageFormat {
  return mime === "image/gif" || /\.gif$/i.test(uri) ? "gif" : "jpg";
}

export function resizeFor(
  width: number,
  height: number
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= MAX_SIDE) return null;
  return width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE };
}

export const isGif = (bytes: Uint8Array): boolean =>
  bytes.length >= 6 &&
  String.fromCharCode(...bytes.subarray(0, 6)).match(/^GIF8[79]a$/) !== null;

// Tên ngẫu nhiên dạng uuid v4 (Hermes không có crypto.randomUUID); bucket riêng tư nên chỉ cần không trùng.
function uuid(): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("");
  const variant = "89ab"[Math.floor(Math.random() * 4)];
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}

export const shiftImagePath = (branchId: string, format: ImageFormat) =>
  `${branchId}/${uuid()}.${format}`;

export type SignedUrl = { url: string; expiresAt: number };

// Ảnh cần xin link mới: chưa có, hoặc link còn dưới 10 phút. Giữ link cũ để ảnh không tải lại mỗi lần realtime.
export function urlsToSign(
  paths: string[],
  cache: Map<string, SignedUrl>,
  nowMs: number
): string[] {
  const minLeft = 10 * 60 * 1000;
  return [...new Set(paths)].filter(
    (p) => (cache.get(p)?.expiresAt ?? 0) - nowMs < minLeft
  );
}
