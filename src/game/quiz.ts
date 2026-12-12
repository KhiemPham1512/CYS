import type { Json } from "../lib/database.types";
import {
  hasStorage,
  readStorage,
  STORAGE_PLACES,
  STORAGE_STATES,
  type ItemStorage,
} from "../catalog/storage";

export type QuizItem = {
  id: string;
  name: string;
  storage: ItemStorage;
};

export type Question = {
  key: string;
  prompt: string;
  choices: string[];
  answer: number;
};

export type PopupLog = {
  day: string;
  count: number;
  lastAt: number;
};

export const POPUP_MAX_PER_DAY = 5;
export const POPUP_GAP_MS = 20 * 60 * 1000;
export const POPUP_CHANCE = 0.35;
export const POPUP_TITLES = [
  "Học bài nè!",
  "Bất ngờ chưa!",
  "Kiểm tra miệng!",
  "Đố vui hạn dùng",
  "Nhớ không ta?",
  "Hỏi nhanh đáp gọn",
];

// Nơi cất kèm nhiệt độ: người chơi chưa quen ký hiệu vẫn hiểu câu hỏi.
const placeText = (p: { label: string; temp: string }) =>
  `${p.label} (${p.temp})`;

// Bỏ số 0 đầu ("01 ngày" = "1 ngày") để không hiện hai đáp án cùng nghĩa.
// toLowerCase, không toLocaleLowerCase("vi"): Hermes Android gọi Intl qua Java, chục nghìn lần làm đơ app ~8 s;
// tiếng Việt không có quy tắc chữ hoa/thường riêng theo locale.
function normalize(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|\D)0+(\d)/g, "$1$2")
    .toLowerCase();
}

// Món trong Danh mục -> dữ liệu câu hỏi (bỏ món ẩn), dùng chung cho đố vui bật lên và đánh boss.
export function toQuizItems(
  rows: { id: string; name: string; is_hidden: boolean; storage: Json }[]
): QuizItem[] {
  return rows
    .filter((r) => !r.is_hidden)
    .map((r) => ({ id: r.id, name: r.name, storage: readStorage(r.storage) }));
}

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// Gom danh sách giá trị duy nhất theo dạng chuẩn hóa để tránh 2 đáp án giống nghĩa cùng xuất hiện
function distinctNormalized(
  values: readonly string[],
  excludeNorm?: string
): string[] {
  const seen = new Set<string>();
  if (excludeNorm !== undefined) seen.add(excludeNorm);
  const out: string[] = [];
  for (const val of values) {
    const norm = normalize(val);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(val);
  }
  return out;
}

function makeQuestion(
  key: string,
  prompt: string,
  correct: string,
  distractorPool: readonly string[],
  rand: () => number
): Question | null {
  const candidates = distinctNormalized(distractorPool, normalize(correct));
  if (candidates.length < 3) return null;

  const picked = shuffle(candidates, rand).slice(0, 3);
  const choices = shuffle([correct, ...picked], rand);
  return {
    key,
    prompt,
    choices,
    answer: choices.indexOf(correct),
  };
}

export function buildQuestions(
  allItems: QuizItem[],
  rand: () => number
): Question[] {
  // Món chưa có Bảo quản (bao bì...) làm đáp án nhiễu thì đoán ra ngay.
  const items = allItems.filter((i) => hasStorage(i.storage));
  const allCellValues: string[] = [];
  const allUsages: string[] = [];

  for (const item of items) {
    if (item.storage.usage?.trim()) {
      allUsages.push(item.storage.usage);
    }
    for (const state of STORAGE_STATES) {
      for (const place of STORAGE_PLACES) {
        const val = item.storage[state.key]?.[place.key];
        if (val?.trim()) allCellValues.push(val);
      }
    }
  }

  const questions: Question[] = [];

  for (const item of items) {
    if (item.storage.usage?.trim()) {
      const q = makeQuestion(
        `usage:${item.id}`,
        `Lượng dùng của ${item.name}?`,
        item.storage.usage,
        allUsages,
        rand
      );
      if (q) questions.push(q);
    }

    for (const state of STORAGE_STATES) {
      for (const place of STORAGE_PLACES) {
        const cellVal = item.storage[state.key]?.[place.key];
        if (!cellVal?.trim()) continue;

        const durationQ = makeQuestion(
          `duration:${item.id}:${state.key}:${place.key}`,
          `${item.name} · ${state.label} · ${placeText(place)}: dùng được bao lâu?`,
          cellVal,
          allCellValues,
          rand
        );
        if (durationQ) questions.push(durationQ);

        const normVal = normalize(cellVal);
        let ambiguous = false;
        const otherItemNames: string[] = [];

        for (const other of items) {
          if (other.id === item.id) continue;
          const otherVal = other.storage[state.key]?.[place.key];
          if (otherVal?.trim() && normalize(otherVal) === normVal) {
            // Bỏ qua vì nhiều món có cùng thời hạn ở ô này sẽ gây mơ hồ đáp án
            ambiguous = true;
            break;
          }
          otherItemNames.push(other.name);
        }

        if (!ambiguous) {
          const whichQ = makeQuestion(
            `which:${item.id}:${state.key}:${place.key}`,
            `Món nào ${state.label.toLowerCase()}, cất ở ${placeText(place)}, dùng được ${cellVal}?`,
            item.name,
            otherItemNames,
            rand
          );
          if (whichQ) questions.push(whichQ);
        }
      }
    }
  }

  return shuffle(questions, rand);
}

export function shouldShowPopup(
  log: PopupLog | null,
  today: string,
  now: number,
  rand: () => number
): boolean {
  if (log) {
    const countToday = log.day === today ? log.count : 0;
    if (countToday >= POPUP_MAX_PER_DAY) return false;
    if (now - log.lastAt < POPUP_GAP_MS) return false;
  }
  return rand() < POPUP_CHANCE;
}

export function recordPopup(
  log: PopupLog | null,
  today: string,
  now: number
): PopupLog {
  const prevCount = log && log.day === today ? log.count : 0;
  return {
    day: today,
    count: prevCount + 1,
    lastAt: now,
  };
}
