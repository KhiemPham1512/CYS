import { View } from "react-native";
import type { Branch } from "../branches/api";
import type { compareUsage } from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Stretch } from "../ui/entrance";
import { Text } from "../ui/Text";
import { num } from "./format";

export function UsageCompare({
  rows,
  branches,
  wide,
}: {
  rows: ReturnType<typeof compareUsage>;
  branches: Branch[];
  wide: boolean;
}) {
  return (
    <View>
      {wide ? (
        <View style={[styles.line, styles.head]}>
          <Text style={[styles.headText, styles.name]}>Món</Text>
          {branches.map((b) => (
            <Text
              key={b.branch_id}
              style={[styles.headText, styles.cell]}
              numberOfLines={1}
            >
              {b.branch_name}
            </Text>
          ))}
        </View>
      ) : null}
      {rows.map((row, i) => {
        const highest = Math.max(...row.averages.map((v) => v ?? 0));
        const cells = row.averages.map((value, n) => {
          const top = highest > 0 && value === highest;
          return (
            <View
              key={branches[n].branch_id}
              style={wide ? styles.cell : styles.entry}
            >
              {wide ? null : (
                <Text style={styles.branch} numberOfLines={1}>
                  {branches[n].branch_name}
                </Text>
              )}
              <Text
                style={[
                  styles.value,
                  !wide && styles.valueNarrow,
                  top && styles.valueTop,
                ]}
              >
                {value === null ? "chưa có" : num(value)}
              </Text>
              <View style={[styles.track, !wide && styles.trackWide]}>
                <Stretch
                  share={value && highest ? value / highest : 0}
                  index={i}
                  style={[styles.fill, top && styles.fillTop]}
                />
              </View>
            </View>
          );
        });
        return (
          <View
            key={`${row.name}|${row.unit}`}
            style={[
              wide ? styles.line : null,
              wide ? styles.row : styles.card,
              i === rows.length - 1 && styles.last,
            ]}
          >
            <Text style={[styles.nameText, wide && styles.name]}>
              {row.name}{" "}
              <Text style={styles.unit}>{row.unit.toLowerCase()}</Text>
            </Text>
            {cells}
          </View>
        );
      })}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    paddingHorizontal: 16,
  },
  head: {
    height: 36,
    borderBottomWidth: 1,
    borderBottomColor: c.hubFrom,
    backgroundColor: c.accentSoft,
  },
  headText: { fontSize: 12, fontWeight: "700", color: c.ink },
  row: { minHeight: 52, borderBottomWidth: 1, borderBottomColor: c.line },
  last: { borderBottomWidth: 0 },
  name: { flex: 1.4, minWidth: 0 },
  nameText: { fontSize: 15, fontWeight: "500", color: c.ink },
  unit: { fontSize: 13, color: c.muted },
  cell: { flex: 1, minWidth: 0, gap: 4 },
  value: {
    fontSize: 15,
    color: c.muted,
    fontVariant: ["tabular-nums"],
  },
  valueNarrow: { width: 60, textAlign: "right" },
  valueTop: { fontSize: 18, fontWeight: "700", color: c.ink },
  track: { height: 4, borderRadius: 2, overflow: "hidden" },
  trackWide: { flex: 1 },
  fill: { height: 4, borderRadius: 2, backgroundColor: c.hubFrom },
  fillTop: { backgroundColor: c.accentDeep },
  card: {
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  entry: { flexDirection: "row", alignItems: "center", gap: 12 },
  branch: { width: 104, fontSize: 14, color: c.muted },
}));
