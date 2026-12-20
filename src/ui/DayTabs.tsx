import { View } from "react-native";
import { Pressable } from "./Pressable";
import { formatDayMonth } from "../stock/expiry";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "./Text";

export { activeDayOf } from "./activeDay";

// Dải tab "Đơn ngày dd/mm" (Nhận hàng, chip Đang về ở Tồn kho). labels: chữ ngày bấm Đặt hàng (placedDayLabels).
export function DayTabs({
  days,
  labels,
  active,
  onPick,
  flush,
}: {
  days: string[];
  labels: Map<string, string>;
  active: string | undefined;
  onPick: (day: string) => void;
  flush?: boolean; // sát lề khi đặt trong khối đã có lề (thanh công cụ Tồn kho)
}) {
  return (
    <View
      style={[styles.row, flush && styles.flush]}
      accessibilityRole="tablist"
    >
      {days.map((d) => (
        <Pressable
          key={d}
          style={[styles.tab, d === active && styles.tabOn]}
          onPress={() => onPick(d)}
          accessibilityRole="tab"
          aria-selected={d === active}
        >
          <Text style={[styles.text, d === active && styles.textOn]}>
            Đơn ngày {labels.get(d) ?? formatDayMonth(d)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  row: { flexDirection: "row", gap: 8, padding: 16, paddingBottom: 8 },
  flush: { paddingHorizontal: 0, paddingTop: 10, paddingBottom: 0 },
  tab: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  text: { fontSize: 15, fontWeight: "600", color: c.ink },
  textOn: { color: c.onAccent },
}));
