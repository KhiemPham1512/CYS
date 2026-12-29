import { useState, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Tables } from "../lib/database.types";
import type { UsageRow } from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Grow, Slot } from "../ui/entrance";
import { Glyph } from "../ui/icons";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { num } from "./format";

const ROW = 52;
const SPARK = { width: 128, height: 28 };
const NOTABLE = 20;

type Sort = "catalog" | "average" | "change";
type Entry = { row: UsageRow; item: Tables<"items"> };

const order: Record<Sort, (a: Entry, b: Entry) => number> = {
  catalog: () => 0,
  average: (a, b) => (b.row.average ?? 0) - (a.row.average ?? 0),
  change: (a, b) => Math.abs(b.row.change ?? 0) - Math.abs(a.row.change ?? 0),
};

export function UsageTable({
  entries,
  wide,
  picked,
  onPick,
  detail,
}: {
  entries: Entry[];
  wide: boolean;
  picked: string | null;
  onPick: (id: string) => void;
  detail?: (id: string) => ReactNode;
}) {
  const [sort, setSort] = useState<Sort>("average");
  const sorted = [...entries].sort(order[sort]);
  const { palette } = useTheme();
  const line = [styles.line, !wide && styles.lineNarrow];
  const average = wide ? styles.average : styles.averageNarrow;
  const change = wide ? styles.change : styles.changeNarrow;
  const head = (key: Sort, label: string, style: object) => (
    <Pressable
      style={[styles.headCell, style]}
      onPress={() => setSort(key)}
      accessibilityRole="button"
      accessibilityLabel={`Xếp theo ${label}`}
      aria-pressed={sort === key}
    >
      <Text style={styles.headText}>{label}</Text>
      {sort === key ? (
        <Glyph name="chevDown" color={palette.accentDeep} size={14} />
      ) : null}
    </Pressable>
  );

  return (
    <View>
      <View style={[line, styles.head]}>
        {head("catalog", "Món", styles.name)}
        {wide ? (
          <Text style={[styles.headText, styles.spark]}>Theo ngày</Text>
        ) : null}
        {head("average", "Mỗi ngày", average)}
        {head("change", wide ? "So kỳ trước" : "Thay đổi", change)}
      </View>
      {sorted.map(({ row, item }, i) => {
        const on = picked === row.id;
        const unit = item.unit.toLowerCase();
        const flags = [
          row.emptyDays > 0 ? `Hết hàng ${row.emptyDays} ngày` : "",
          row.discarded > 0 ? `Bỏ ${num(row.discarded)} ${unit}` : "",
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <Slot key={row.id} top={i * ROW} glide={!detail || !picked}>
            <Pressable
              style={(state) => {
                const { pressed, hovered } = state as {
                  pressed: boolean;
                  hovered?: boolean;
                };
                return [
                  line,
                  styles.row,
                  i === sorted.length - 1 && !on && styles.last,
                  (hovered || pressed) && styles.hover,
                  on && styles.on,
                ];
              }}
              onPress={() => onPick(row.id)}
              accessibilityRole="button"
              accessibilityLabel={[
                `${item.name}: ${
                  row.average === null
                    ? "chưa có số"
                    : `${num(row.average)} ${unit} mỗi ngày`
                }`,
                `so kỳ trước ${changeText(row.change)}`,
                flags,
              ]
                .filter(Boolean)
                .join(", ")}
              {...(detail ? { "aria-expanded": on } : { "aria-pressed": on })}
            >
              <View style={styles.name}>
                <Text
                  style={[styles.nameText, on && styles.nameOn]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {flags ? (
                  <Text style={styles.flag} numberOfLines={1}>
                    {flags}
                  </Text>
                ) : null}
              </View>
              {wide ? (
                <Grow
                  key={row.series.length}
                  index={i}
                  style={[styles.spark, SPARK]}
                >
                  <Spark series={row.series} color={palette.hubFrom} />
                </Grow>
              ) : null}
              <Text
                style={[
                  average,
                  styles.averageText,
                  !row.average && styles.zero,
                ]}
              >
                {row.average === null ? "" : num(row.average)}{" "}
                <Text style={styles.unit}>{unit}</Text>
              </Text>
              <Text
                style={[
                  change,
                  styles.changeText,
                  Math.abs(row.change ?? 0) >= NOTABLE && styles.notable,
                ]}
              >
                {changeText(row.change)}
              </Text>
            </Pressable>
            {on && detail ? (
              <View style={styles.detail}>{detail(row.id)}</View>
            ) : null}
          </Slot>
        );
      })}
    </View>
  );
}

function Spark({
  series,
  color,
}: {
  series: (number | null)[];
  color: string;
}) {
  const highest = Math.max(...series.map((v) => v ?? 0));
  const step = SPARK.width / series.length;
  const width = Math.min(12, step - 1);
  const d = series
    .map((value, i) => {
      if (!value || !highest) return "";
      const height = Math.max(1, (value / highest) * SPARK.height);
      return `M${(i * step).toFixed(1)} ${SPARK.height}v${-height.toFixed(1)}h${width.toFixed(1)}V${SPARK.height}z`;
    })
    .join("");
  return (
    <Svg width={SPARK.width} height={SPARK.height}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

const changeText = (value: number | null) =>
  value === null
    ? "chưa có"
    : value === 0
      ? "như cũ"
      : `${value > 0 ? "+" : "−"}${Math.abs(value)}%`;

const styles = themedStyles((c: Palette) => ({
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
  },
  lineNarrow: { gap: 8, paddingHorizontal: 12 },
  head: {
    height: 36,
    borderBottomWidth: 1,
    borderBottomColor: c.hubFrom,
    backgroundColor: c.accentSoft,
  },
  headCell: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  headText: { fontSize: 12, fontWeight: "700", color: c.ink },
  row: { height: ROW, borderBottomWidth: 1, borderBottomColor: c.line },
  last: { borderBottomWidth: 0 },
  hover: { backgroundColor: c.bg },
  on: { backgroundColor: c.accentSoft },
  name: { flex: 1, minWidth: 0 },
  nameText: { fontSize: 15, fontWeight: "500", color: c.ink },
  nameOn: { fontWeight: "700", color: c.accentDeep },
  flag: { fontSize: 12, fontWeight: "600", color: c.amber },
  spark: { width: SPARK.width },
  average: { width: 104, justifyContent: "flex-end", textAlign: "right" },
  averageNarrow: { width: 84, justifyContent: "flex-end", textAlign: "right" },
  averageText: {
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
    fontVariant: ["tabular-nums"],
  },
  zero: { color: c.muted },
  unit: { fontSize: 13, fontWeight: "500", color: c.muted },
  change: { width: 92, justifyContent: "flex-end", textAlign: "right" },
  changeNarrow: { width: 68, justifyContent: "flex-end", textAlign: "right" },
  changeText: {
    fontSize: 14,
    color: c.muted,
    fontVariant: ["tabular-nums"],
  },
  notable: { fontWeight: "700", color: c.ink },
  detail: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
}));
