// Thông số 3 độ khó (spec §5.3). Phiên G5 sở hữu và chỉnh sau khi chơi thử.
import type { Difficulty, DifficultyConfig } from "./types";

export const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  de: {
    difficulty: "de",
    shiftMs: 480_000,
    maxCustomers: 1,
    maxCups: 1,
    patienceMs: 240_000,
    tolerance: 0.25,
    inputMode: "buttons",
    hint: "always",
    peekPenalty: 0,
    manualDoors: false,
    doorOpenLimitMs: 0,
    addonRate: 0.15,
    specialEvery: 15,
    specials: false,
  },
  vua: {
    difficulty: "vua",
    shiftMs: 600_000,
    maxCustomers: 3,
    maxCups: 2,
    patienceMs: 180_000,
    tolerance: 0.15,
    inputMode: "guided",
    hint: "peek",
    peekPenalty: 5,
    manualDoors: false,
    doorOpenLimitMs: 0,
    addonRate: 0.3,
    specialEvery: 15,
    specials: false,
  },
  kho: {
    difficulty: "kho",
    shiftMs: 720_000,
    maxCustomers: 5,
    maxCups: 3,
    patienceMs: 120_000,
    tolerance: 0.08,
    inputMode: "free",
    hint: "peek",
    peekPenalty: 15,
    manualDoors: true,
    doorOpenLimitMs: 8_000,
    addonRate: 0.45,
    specialEvery: 15,
    specials: true,
  },
};

/** Điểm cộng/trừ (spec §5.5). Điểm ly = SERVE + điểm từng bước + thưởng nhanh; khách đặc biệt x2. */
export const POINTS = {
  serve: 30,
  stepOk: 10, // bước đúng, lượng trong sai số (hoặc bước không có lượng)
  stepOff: 5, // lượng lệch vừa (≤ 2× sai số)
  speedMax: 30, // giao ngay lúc khách tới; về 0 khi hết kiên nhẫn
  specialTip: 2,
  penalty: {
    wrong_order: 10,
    missed_action: 10,
    wrong_item: 10,
    amount_off: 10,
    wrong_size: 15,
    missing_step: 20,
    wrong_customer: 20,
    customer_left: 25,
    door_open: 5,
    discard: 5,
  },
} as const;

/** Điểm tối thiểu cho 1, 2, 3 sao. */
export const STARS: Record<Difficulty, [number, number, number]> = {
  de: [250, 800, 1300],
  vua: [375, 1125, 2000],
  kho: [480, 1440, 2640],
};

export const FIRST_ARRIVAL_MS = 500;
export const ARRIVAL_GAP_MS: [number, number] = [3_000, 8_000];
export const IMPATIENT_AT = 0.6; // phần kiên nhẫn đã dùng thì khách sốt ruột
export const LEAVE_ANIM_MS = 1_500; // khách đã nhận/bỏ đi còn đứng bao lâu rồi biến mất
