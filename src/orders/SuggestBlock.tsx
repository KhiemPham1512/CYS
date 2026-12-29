import { View } from "react-native";
import type { Tables } from "../lib/database.types";
import { formatItemQty } from "../stock/qty";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import type { Forecast, ForecastRow } from "./suggest";

type Item = Tables<"items">;
type Items = Map<string, Item>;

const needed = (row: ForecastRow) => row.qty > 0 || row.consider;

export type SuggestGroup = {
  id: string;
  name: string;
  rows: ForecastRow[];
};

export const suggestGroups = (
  plan: Forecast,
  groups: { id: string; name: string }[]
): SuggestGroup[] =>
  groups
    .map(({ id, name }) => ({
      id,
      name,
      rows: plan.rows.filter((r) => r.groupId === id),
    }))
    .filter((g) => g.rows.length > 0);

export const suggestSize = (group: SuggestGroup) =>
  2 + group.rows.filter(needed).length;

export function countWarning(plan: Forecast, items: Items): string | null {
  const due = plan.rows.filter((r) => !items.get(r.itemId)?.skip_count);
  const missing = due.filter((r) => (r.countedOn ?? "") < plan.day).length;
  if (missing === 0) return null;
  return missing === due.length
    ? "Hôm nay chưa Kiểm kho nên số có thể lệch. Kiểm kho xong mở lại."
    : `${missing} món chưa kiểm hôm nay, số của các món này có thể lệch.`;
}

function reason(row: ForecastRow, item: Item, day: string): string {
  const amount = (qty: number) =>
    formatItemQty(item, Math.round(qty * 10) / 10);
  return [
    `Còn ${amount(row.onHand)}`,
    row.incoming > 0 ? `đang về ${amount(row.incoming)}` : "",
    `dùng ${amount(row.rate)} mỗi ngày`,
    row.wasted > 0 ? `${amount(row.wasted)} sẽ hết hạn` : "",
    row.capped
      ? row.shelfDays
        ? `đặt ít vì hạn ${row.shelfDays} ngày`
        : "đặt ít vì hạn ngắn"
      : "",
    row.learned > 0 ? "tăng theo thói quen đặt của quán" : "",
    row.learned < 0 ? "giảm theo thói quen đặt của quán" : "",
    row.estimated ? "hạn tính từ ngày nhận" : "",
    (row.countedOn ?? "") < day && !item.skip_count ? "chưa kiểm hôm nay" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

export function SuggestBlock({
  group,
  items,
  day,
}: {
  group: SuggestGroup;
  items: Items;
  day: string;
}) {
  const shown = group.rows
    .filter(needed)
    .sort((a, b) => Number(b.qty > 0) - Number(a.qty > 0));
  const enough = group.rows.filter((r) => !needed(r));
  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Text style={[styles.title, styles.name]}>{group.name}</Text>
        <Text style={styles.headText}>Nên đặt</Text>
      </View>
      {shown.map((row) => {
        const item = items.get(row.itemId)!;
        return (
          <View key={row.itemId} style={styles.row} accessible>
            <View style={styles.name}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.reason}>{reason(row, item, day)}</Text>
            </View>
            <Text style={row.qty > 0 ? styles.amount : styles.consider}>
              {row.qty > 0 ? formatItemQty(item, row.qty) : "cân nhắc"}
            </Text>
          </View>
        );
      })}
      {enough.length > 0 ? (
        <Text style={styles.enough}>
          Đủ hàng: {enough.map((r) => items.get(r.itemId)!.name).join(", ")}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  panel: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 40,
    gap: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: c.hubFrom,
    backgroundColor: c.accentSoft,
  },
  title: { fontSize: 16, fontWeight: "700", color: c.ink },
  headText: { fontSize: 12, fontWeight: "700", color: c.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  name: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 15, fontWeight: "500", color: c.ink },
  reason: { fontSize: 13, lineHeight: 18, color: c.muted },
  amount: {
    maxWidth: 120,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    color: c.accentDeep,
  },
  consider: { fontSize: 13, fontWeight: "600", color: c.amber },
  enough: { padding: 16, fontSize: 13, lineHeight: 19, color: c.muted },
}));
