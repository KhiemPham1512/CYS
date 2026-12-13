// Giờ 3 ca của Chi nhánh (giờ Việt Nam), dạng phẳng [bắt đầu 1, kết thúc 1, ..., kết thúc 3] như cột branch_settings.shifts.
export const SHIFT_COUNT = 3;

// Máy chủ trả "07:00:00".
export const shiftText = (t: string) => t.slice(0, 5);

// Nhận "7", "7h", "7h30", "7:30", "07:30"; trả "HH:MM" hoặc null. Cho phép 24:00 (hết ngày).
function parseTime(raw: string): string | null {
  const m = /^(\d{1,2})(?:[h:](\d{2})?)?$/i.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// Cùng luật với private.valid_shifts: bắt đầu < kết thúc, ca sau không bắt đầu trước khi ca trước kết thúc.
export function parseShifts(
  texts: string[]
): { shifts: string[] } | { error: string } {
  const shifts: string[] = [];
  for (let i = 0; i < SHIFT_COUNT * 2; i++) {
    const t = parseTime(texts[i] ?? "");
    const ca = Math.floor(i / 2) + 1;
    const end = i % 2 === 1;
    if (!t)
      return {
        error: `Ca ${ca}: giờ ${end ? "kết thúc" : "bắt đầu"} không hợp lệ`,
      };
    const prev = shifts[i - 1];
    if (end && t <= prev)
      return { error: `Ca ${ca}: giờ kết thúc phải sau giờ bắt đầu` };
    if (!end && prev && t < prev)
      return { error: `Ca ${ca} bắt đầu trước khi Ca ${ca - 1} kết thúc` };
    shifts.push(t);
  }
  return { shifts };
}
