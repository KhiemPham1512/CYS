import { useState } from "react";
import { View } from "react-native";
import type { Tables } from "../lib/database.types";
import {
  weekdayAverages,
  weekdayIndex,
  type ItemUsage,
  type UsageRow,
} from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Column, Level } from "../ui/entrance";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { num, shortDay } from "./format";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const CHART = 148;
const SMALL_CHART = 44;

export function UsageDetail({
  row,
  item,
  usage,
  days,
}: {
  row: UsageRow;
  item: Tables<"items">;
  usage: ItemUsage;
  days: string[];
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const unit = item.unit.toLowerCase();
  const highest = Math.max(0, ...row.series.map((v) => v ?? 0));
  const share = (value: number | null) =>
    value && highest ? value / highest : 0;
  const at = days.indexOf(picked ?? "");
  const shown = at >= 0 ? at : highest > 0 ? row.series.indexOf(highest) : -1;
  const shownValue = shown < 0 ? null : row.series[shown];
  const weekdays = weekdayAverages(row.series, days);
  const busiest = Math.max(0, ...weekdays.map((v) => v ?? 0));
  const axis = (day: string, i: number) =>
    days.length <= 7
      ? WEEKDAYS[weekdayIndex(day)]
      : days.length <= 14 || i % 5 === 4
        ? day.slice(8, 10)
        : "";

  return (
    <View style={styles.root}>
      <View style={styles.readout}>
        <Text style={styles.readValue}>
          {shownValue === null ? "Chưa có số" : `${num(shownValue)} ${unit}`}
        </Text>
        {shown < 0 ? null : (
          <Text style={[styles.muted, styles.when]} numberOfLines={1}>
            {at >= 0 ? "" : "Cao nhất "}
            {WEEKDAYS[weekdayIndex(days[shown])]} {shortDay(days[shown])}
            {usage.empty.has(days[shown]) ? ", hết hàng" : ""}
          </Text>
        )}
      </View>
      <View>
        <View style={styles.plot}>
          {days.map((day, i) => {
            const value = row.series[i];
            const out = usage.empty.has(day);
            return (
              <Pressable
                key={day}
                style={() => styles.slot}
                onPress={() => setPicked(day)}
                onHoverIn={() => setPicked(day)}
                onHoverOut={() => setPicked(null)}
                onFocus={() => setPicked(day)}
                onBlur={() => setPicked(null)}
                accessibilityRole="button"
                accessibilityLabel={`${WEEKDAYS[weekdayIndex(day)]} ${shortDay(day)}: ${
                  value === null ? "chưa có số" : `${num(value)} ${unit}`
                }${out ? ", cuối ngày hết hàng" : ""}`}
              >
                <Column
                  share={share(value)}
                  height={CHART}
                  index={i}
                  style={[
                    styles.bar,
                    i === shown ? styles.barOn : styles.barRest,
                  ]}
                />
                <Text
                  style={[
                    styles.axis,
                    i === shown && styles.axisOn,
                    out && styles.axisOut,
                  ]}
                >
                  {axis(day, i)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {row.average ? (
          <Level
            share={share(row.average)}
            height={CHART}
            style={styles.average}
          />
        ) : null}
      </View>
      {row.average ? (
        <View style={styles.legend}>
          <View style={styles.dash} />
          <Text style={styles.muted}>
            Trung bình {num(row.average)} {unit} mỗi ngày
          </Text>
        </View>
      ) : null}
      {row.emptyDays > 0 ? (
        <Text style={styles.warn}>
          Hết hàng {row.emptyDays} ngày, nhu cầu thật có thể cao hơn.
        </Text>
      ) : null}
      {days.length > 7 && busiest > 0 ? (
        <View style={styles.week}>
          <Text style={styles.muted}>Trung bình theo thứ</Text>
          <View style={styles.plot}>
            {weekdays.map((value, i) => (
              <View key={WEEKDAYS[i]} style={styles.weekday}>
                <Text style={styles.weekValue}>
                  {value === null ? "" : num(value)}
                </Text>
                <Column
                  share={value ? value / busiest : 0}
                  height={SMALL_CHART}
                  index={i}
                  style={[
                    styles.bar,
                    value === busiest ? styles.barOn : styles.barRest,
                  ]}
                />
                <Text style={styles.axis}>{WEEKDAYS[i]}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  root: { gap: 12 },
  readout: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  readValue: { fontSize: 22, fontWeight: "700", color: c.ink },
  muted: { fontSize: 13, color: c.muted },
  when: { flexShrink: 1 },
  plot: { flexDirection: "row", alignItems: "flex-end", gap: 2 },
  slot: { flex: 1, minWidth: 0, alignItems: "center", gap: 4 },
  bar: {
    maxWidth: 24,
    width: "76%",
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barOn: { backgroundColor: c.accentDeep },
  barRest: { backgroundColor: c.hubFrom },
  axis: {
    width: 22,
    height: 16,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    color: c.muted,
  },
  axisOn: { fontWeight: "700", color: c.ink },
  axisOut: { fontWeight: "700", color: c.amber },
  average: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: c.muted,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dash: {
    width: 16,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: c.muted,
  },
  warn: { fontSize: 13, color: c.amber },
  week: { gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line },
  weekday: { flex: 1, alignItems: "center", gap: 2 },
  weekValue: { fontSize: 11, lineHeight: 16, color: c.ink },
}));
