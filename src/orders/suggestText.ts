import type { Tables } from "../lib/database.types";
import { addDuration, formatDayMonth } from "../stock/expiry";
import { formatItemQty } from "../stock/qty";
import {
  orderLimit,
  type Forecast,
  type ForecastDay,
  type ForecastRow,
} from "./suggest";

type Item = Pick<
  Tables<"items">,
  "case_size" | "unit" | "record_by_percent" | "skip_count" | "sheet"
>;

export const needed = (row: ForecastRow) => row.qty > 0 || row.consider;

export type SuggestGroup = {
  id: string;
  name: string;
  rows: ForecastRow[];
};

export const suggestGroups = (
  plan: ForecastDay,
  groups: { id: string; name: string }[]
): SuggestGroup[] =>
  groups
    .map(({ id, name }) => ({
      id,
      name,
      rows: plan.rows.filter((r) => r.groupId === id),
    }))
    .filter((g) => g.rows.length > 0);

const DAY_NAMES = ["Hôm nay", "Mai", "Kia"];

export const planDays = (plan: Forecast): (ForecastDay & { name: string })[] =>
  [plan, ...plan.later].map(({ day, ordering, rows }, i) => ({
    day,
    ordering,
    rows,
    name: `${DAY_NAMES[i]} ${formatDayMonth(day)}`,
  }));

export const GUESS_NOTE =
  "Đoán theo mức dùng, coi như các hôm trước đặt đúng đề xuất. Tới hôm đó Kiểm kho xong mở lại sẽ có số sát hơn.";

export const restNote = (plan: Forecast, shown: ForecastDay) =>
  shown.ordering
    ? null
    : `Đặt hàng 2 ngày 1 lần: ${formatDayMonth(shown.day)} không đặt. Kỳ tới ${formatDayMonth(
        [plan, ...plan.later].find((d) => d.ordering && d.day > shown.day)
          ?.day ?? addDuration(shown.day, 1, "day")
      )}.`;

export const suggestSize = (group: SuggestGroup) =>
  2 + group.rows.filter(needed).length;

export function countWarning(
  plan: Forecast,
  items: Map<string, Item>
): string | null {
  const due = plan.rows.filter((r) => !items.get(r.itemId)?.skip_count);
  const missing = due.filter((r) => (r.countedOn ?? "") < plan.day).length;
  if (missing === 0) return null;
  return missing === due.length
    ? "Hôm nay chưa Kiểm kho nên số có thể lệch. Kiểm kho trước cho sát."
    : `${missing} món chưa kiểm hôm nay, số của các món này có thể lệch.`;
}

export function suggestReason(
  row: ForecastRow,
  item: Item,
  day: string
): string {
  const amount = (qty: number) =>
    formatItemQty(item, Math.round(qty * 10) / 10);
  return [
    `${row.guessed ? "Cuối ngày đoán còn" : "Còn"} ${amount(row.onHand)}`,
    row.incoming > 0
      ? `${row.guessed ? "sẽ" : "đang"} về ${amount(row.incoming)}`
      : "",
    `dùng ${amount(row.rate)} mỗi ngày`,
    row.wasted > 0 ? `${amount(row.wasted)} sẽ hết hạn` : "",
    row.capped
      ? row.shelfDays
        ? `đặt ít vì hạn ${row.shelfDays} ngày`
        : "đặt ít vì hạn ngắn"
      : "",
    row.limited
      ? `tối đa ${amount(orderLimit(item.sheet) ?? 0)} mỗi lần đặt`
      : "",
    row.learned > 0 ? "tăng theo thói quen đặt của quán" : "",
    row.learned < 0 ? "giảm theo thói quen đặt của quán" : "",
    row.estimated ? "hạn tính từ ngày nhận" : "",
    !row.guessed && (row.countedOn ?? "") < day && !item.skip_count
      ? "chưa kiểm hôm nay"
      : "",
  ]
    .filter(Boolean)
    .join(", ");
}
