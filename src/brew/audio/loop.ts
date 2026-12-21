// Khoảng lặp của bài nhạc (giây): bỏ mẫu im lặng bộ mã hóa mp3 chèn ở đầu/cuối, trình giải mã không tự cắt thì chỗ nối bị khựng.
const SILENT = 1e-4;

export function loopBounds(
  channels: Float32Array[],
  sampleRate: number
): { start: number; end: number } {
  const len = channels[0]?.length ?? 0;
  const loud = (i: number) => channels.some((c) => Math.abs(c[i]) > SILENT);
  let first = 0;
  while (first < len && !loud(first)) first++;
  if (first === len) return { start: 0, end: len / sampleRate };
  let last = len - 1;
  while (!loud(last)) last--;
  return { start: first / sampleRate, end: (last + 1) / sampleRate };
}
