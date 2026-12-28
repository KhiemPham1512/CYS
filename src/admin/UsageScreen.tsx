import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import type { Branch } from "../branches/api";
import { loadCatalog } from "../catalog/api";
import { debounce } from "../lib/debounce";
import type { Tables } from "../lib/database.types";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { loadMovements, subscribeMovements } from "../stock/api";
import { localDate } from "../stock/ledger";
import {
  changePercent,
  compareUsage,
  cupEstimate,
  periodDays,
  summarizeUsage,
  usageByItem,
  weekdayIndex,
  type ItemUsage,
} from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Choices } from "../ui/Choices";
import { Grow, Rise, useCountUp } from "../ui/entrance";
import { Loading } from "../ui/Loading";
import { PageHeader } from "../ui/PageHeader";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { SuggestPanel } from "./SuggestPanel";

type Props = { branchId: string; branches: Branch[] | null };

type Data = {
  branchId: string;
  name: string;
  groups: Tables<"item_groups">[];
  items: Tables<"items">[];
  usage: Map<string, ItemUsage>;
};

const PERIODS = [7, 14, 30];
const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const CHART_HEIGHT = 140;

const num = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const weekdayOf = (day: string) => WEEKDAYS[weekdayIndex(day)];

async function loadData(branchId: string, name: string): Promise<Data> {
  const [catalog, movements] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
  ]);
  return { branchId, name, ...catalog, usage: usageByItem(movements) };
}

export function UsageScreen({ branchId, branches }: Props) {
  const [data, setData] = useState<Data[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [length, setLength] = useState(7);
  const [groupName, setGroupName] = useState<string | null>(null);
  const [view, setView] = useState<"used" | "suggest">("used");

  const latest = useRef(0);
  const fetchData = useCallback(async () => {
    const request = ++latest.current;
    const wanted =
      comparing && branches
        ? branches.map((b) => ({ id: b.branch_id, name: b.branch_name }))
        : [{ id: branchId, name: "" }];
    try {
      const next = await Promise.all(wanted.map((b) => loadData(b.id, b.name)));
      if (request !== latest.current) return;
      setData(next);
      setError(false);
    } catch {
      if (request === latest.current) setError(true);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [branchId, branches, comparing]);

  useEffect(() => {
    setLoading(true);
    void fetchData();
    const reload = debounce(() => void fetchData());
    const unsubscribe = subscribeMovements(branchId, reload);
    return () => {
      reload.cancel();
      unsubscribe();
    };
  }, [branchId, fetchData]);

  const own = data.find((d) => d.branchId === branchId);

  const groups = useMemo(
    () =>
      own
        ? own.groups
            .filter((g) =>
              own.items.some((i) => i.group_id === g.id && own.usage.has(i.id))
            )
            .sort((a, b) => a.sort_order - b.sort_order)
        : [],
    [own]
  );
  const group = groups.find((g) => g.name === groupName) ?? groups[0];

  const lastDay = useMemo(() => {
    let last = "";
    for (const d of data)
      for (const u of d.usage.values())
        for (const day of [...u.used.keys(), ...u.discarded.keys()])
          if (day > last) last = day;
    return last || localDate(new Date().toISOString());
  }, [data]);

  const controls = (
    <View style={styles.controls}>
      {branches ? (
        <Choices
          label="Phạm vi"
          options={[
            { key: false, label: "Quán đang chọn" },
            { key: true, label: "So sánh các quán" },
          ]}
          value={comparing}
          onChange={setComparing}
        />
      ) : null}
      <Choices
        label="Số ngày"
        options={PERIODS.map((p) => ({ key: p, label: `${p} ngày` }))}
        value={length}
        onChange={setLength}
      />
      {group ? (
        <Choices
          label="Nhóm"
          options={groups.map((g) => ({ key: g.name, label: g.name }))}
          value={group.name}
          onChange={setGroupName}
        />
      ) : null}
    </View>
  );

  const viewChoices = (
    <Choices
      label="Loại số liệu"
      options={[
        { key: "used", label: "Đã dùng" },
        { key: "suggest", label: "AI đặt hàng" },
      ]}
      value={view}
      onChange={setView}
    />
  );
  if (view === "suggest")
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <PageHeader
          title="Số liệu"
          sub="Đề xuất đặt hàng chạy thử, nhân viên không thấy"
        />
        {viewChoices}
        <SuggestPanel branchId={branchId} />
      </ScrollView>
    );

  if (loading)
    return (
      <View style={styles.page}>
        <PageHeader title="Số liệu" />
        {viewChoices}
        <Loading />
      </View>
    );
  if (error || !own)
    return (
      <View style={styles.page}>
        <PageHeader title="Số liệu" />
        {viewChoices}
        <Text style={styles.error}>Không tải được số liệu.</Text>
        <Pressable
          style={styles.retry}
          accessibilityRole="button"
          onPress={() => void fetchData()}
        >
          <Text style={styles.retryText}>Thử lại</Text>
        </Pressable>
      </View>
    );

  const days = periodDays(lastDay, length);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader
        title="Số liệu"
        sub={`Lượng đã dùng, tính từ Kiểm kho · ${shortDay(days[0])} đến ${shortDay(lastDay)}`}
      />
      {viewChoices}
      {controls}
      {!group ? (
        <Text style={styles.empty}>
          Chưa có số liệu. Cần Kiểm kho ít nhất hai ngày để tính lượng đã dùng.
        </Text>
      ) : comparing ? (
        <Comparison data={data} groupName={group.name} days={days} />
      ) : (
        <BranchReport data={own} groupId={group.id} days={days} />
      )}
    </ScrollView>
  );
}

function BranchReport({
  data,
  groupId,
  days,
}: {
  data: Data;
  groupId: string;
  days: string[];
}) {
  const items = data.items.filter((i) => i.group_id === groupId);
  const ids = items.map((i) => i.id);
  const byId = new Map(items.map((i) => [i.id, i]));
  const units = new Set(items.map((i) => i.unit.toLowerCase()));
  const unit = units.size === 1 ? [...units][0] : "đơn vị";
  const now = summarizeUsage(data.usage, ids, days);
  const previousDays = periodDays(days[0], days.length + 1).slice(0, -1);
  const before = summarizeUsage(data.usage, ids, previousDays);
  const change = changePercent(now, before);
  const week = periodDays(days[days.length - 1], 7);
  const cups = cupEstimate(data.usage, data.items, week);
  const cupsBefore = cupEstimate(
    data.usage,
    data.items,
    periodDays(week[0], 8).slice(0, -1)
  );
  const most = Math.max(0, ...now.items.map((i) => i.total));

  return (
    <>
      <View style={styles.cards}>
        <Card
          index={0}
          title="Đã dùng"
          amount={now.total}
          unit={unit}
          note={
            now.average === null
              ? "Chưa có số trong kỳ này"
              : `TB ${num(now.average)}/ngày${
                  change === null
                    ? ""
                    : ` · ${change > 0 ? "tăng" : change < 0 ? "giảm" : "bằng"}${change ? ` ${Math.abs(change)}%` : ""} so với kỳ trước`
                }`
          }
        />
        <Card
          index={1}
          title="Đã bỏ vì hết hạn"
          amount={now.discarded}
          unit={unit}
          note={`Kỳ trước ${num(before.discarded)} ${unit}`}
        />
        {cups === null ? null : (
          <Card
            index={2}
            title="Ước tính ly, 7 ngày"
            amount={cups}
            unit="ly"
            note={
              cupsBefore === null
                ? "Tính từ số cây Ly, mỗi cây 25 ly"
                : `7 ngày trước đó ${num(cupsBefore)} ly · mỗi cây 25 ly`
            }
          />
        )}
      </View>
      <Columns
        index={3}
        title="Theo ngày"
        unit={unit}
        bars={days.map((day, i) => ({
          key: day,
          value: now.byDay[i],
          axis: days.length <= 14 || i % 5 === 0 ? day.slice(8, 10) : "",
          name: `${weekdayOf(day)} ${shortDay(day)}`,
        }))}
      />
      <Columns
        index={4}
        title="Trung bình theo thứ"
        unit={unit}
        bars={now.weekdays.map((value, i) => ({
          key: WEEKDAYS[i],
          value,
          axis: WEEKDAYS[i],
          name: WEEKDAYS[i],
        }))}
      />
      <Rise index={5} style={styles.panel} hoverStyle={styles.hover}>
        <Text style={styles.panelTitle}>Dùng nhiều nhất</Text>
        {now.items.length === 0 ? (
          <Text style={styles.empty}>Không có số trong kỳ này.</Text>
        ) : (
          now.items.map((row) => {
            const item = byId.get(row.id)!;
            return (
              <View key={row.id} style={styles.row}>
                <View style={styles.rowHead}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowValue}>
                    {num(row.total)} {item.unit.toLowerCase()} · TB{" "}
                    {num(row.average)}/ngày
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${most ? (row.total / most) * 100 : 0}%` },
                    ]}
                  />
                </View>
                {row.empty ? (
                  <Text style={styles.warn}>
                    Có ngày hết hàng, nhu cầu thật có thể cao hơn
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
      </Rise>
    </>
  );
}

function Card({
  index,
  title,
  amount,
  unit,
  note,
}: {
  index: number;
  title: string;
  amount: number;
  unit: string;
  note: string;
}) {
  const shown = useCountUp(amount);
  return (
    <Rise index={index} style={styles.card} hoverStyle={styles.hover}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text
        style={styles.cardValue}
        accessibilityLabel={`${num(amount)} ${unit}`}
      >
        {num(shown)} {unit}
      </Text>
      <Text style={styles.cardNote}>{note}</Text>
    </Rise>
  );
}

function Columns({
  index,
  title,
  unit,
  bars,
}: {
  index: number;
  title: string;
  unit: string;
  bars: { key: string; value: number | null; axis: string; name: string }[];
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const highest = Math.max(0, ...bars.map((b) => b.value ?? 0));
  const shown =
    bars.find((b) => b.key === picked) ??
    bars.find((b) => highest > 0 && b.value === highest);
  const read = (value: number | null) =>
    value === null ? "chưa có số" : `${num(value)} ${unit}`;

  return (
    <Rise index={index} style={styles.panel} hoverStyle={styles.hover}>
      <View style={styles.rowHead}>
        <Text style={styles.panelTitle}>{title}</Text>
        <Text style={styles.rowValue}>
          {shown
            ? `${picked ? "" : "Cao nhất: "}${shown.name} · ${read(shown.value)}`
            : "Chưa có số"}
        </Text>
      </View>
      <View style={styles.plot}>
        {bars.map((b, i) => (
          <Pressable
            key={b.key}
            style={styles.column}
            onPress={() => setPicked(b.key)}
            onHoverIn={() => setPicked(b.key)}
            onHoverOut={() => setPicked(null)}
            onFocus={() => setPicked(b.key)}
            accessibilityRole="button"
            accessibilityLabel={`${b.name}: ${read(b.value)}`}
          >
            <View style={styles.columnArea}>
              <Grow
                index={i}
                style={[
                  styles.bar,
                  picked === b.key && styles.barOn,
                  {
                    height:
                      b.value && highest
                        ? Math.max(2, (b.value / highest) * CHART_HEIGHT)
                        : 0,
                  },
                ]}
              />
            </View>
            <Text style={styles.axis} numberOfLines={1}>
              {b.axis}
            </Text>
          </Pressable>
        ))}
      </View>
    </Rise>
  );
}

function Comparison({
  data,
  groupName,
  days,
}: {
  data: Data[];
  groupName: string;
  days: string[];
}) {
  const rows = compareUsage(data, groupName, days);
  const wide = useWindowDimensions().width >= WIDE_LAYOUT;
  const read = (value: number | null) =>
    value === null ? "chưa có" : num(value);
  if (rows.length === 0)
    return <Text style={styles.empty}>Không có số trong kỳ này.</Text>;
  return (
    <Rise style={styles.panel} hoverStyle={styles.hover}>
      <Text style={styles.panelTitle}>Trung bình mỗi ngày</Text>
      {wide ? (
        <View>
          <View style={[styles.tableRow, styles.tableHead]}>
            <Text style={[styles.cellName, styles.headText]}>Món</Text>
            {data.map((d) => (
              <Text key={d.branchId} style={[styles.cell, styles.headText]}>
                {d.name}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={`${row.name}|${row.unit}`} style={styles.tableRow}>
              <Text style={styles.cellName}>
                {row.name} ({row.unit.toLowerCase()})
              </Text>
              {row.averages.map((value, i) => (
                <Text key={data[i].branchId} style={styles.cell}>
                  {read(value)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : (
        rows.map((row) => (
          <View key={`${row.name}|${row.unit}`} style={styles.entry}>
            <Text style={styles.rowName}>
              {row.name} ({row.unit.toLowerCase()})
            </Text>
            {row.averages.map((value, i) => (
              <View key={data[i].branchId} style={styles.rowHead}>
                <Text style={styles.rowValue}>{data[i].name}</Text>
                <Text style={styles.entryValue}>{read(value)}</Text>
              </View>
            ))}
          </View>
        ))
      )}
    </Rise>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16, gap: 16 },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 8, columnGap: 24 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    flexGrow: 1,
    flexBasis: 220,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  cardTitle: { fontSize: 14, color: c.muted },
  cardValue: { fontSize: 24, fontWeight: "700", color: c.ink },
  cardNote: { fontSize: 13, color: c.muted },
  panel: {
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  hover: { borderColor: c.accent },
  panelTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  rowHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
  },
  row: { gap: 4 },
  rowName: { fontSize: 15, fontWeight: "600", color: c.ink },
  rowValue: { fontSize: 14, color: c.muted },
  track: { height: 8, borderRadius: 4, backgroundColor: c.accentSoft },
  fill: { height: 8, borderRadius: 4, backgroundColor: c.accentDeep },
  warn: { fontSize: 13, color: c.amber },
  plot: { flexDirection: "row", alignItems: "flex-end", gap: 2 },
  column: { flex: 1, alignItems: "center", gap: 4 },
  columnArea: {
    height: CHART_HEIGHT,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  bar: {
    width: "70%",
    maxWidth: 40,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: c.accentDeep,
  },
  barOn: { backgroundColor: c.ink },
  axis: { fontSize: 11, color: c.muted },
  tableRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  tableHead: { backgroundColor: c.accentSoft },
  headText: {
    fontSize: 11,
    fontWeight: "700",
    color: c.accentDeep,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  entry: {
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  entryValue: { fontSize: 14, color: c.ink },
  cellName: { flex: 2, minWidth: 180, fontSize: 14, color: c.ink },
  cell: {
    flex: 1,
    minWidth: 90,
    fontSize: 14,
    color: c.ink,
    textAlign: "right",
  },
  empty: { fontSize: 15, color: c.muted },
  error: { fontSize: 15, fontWeight: "600", color: c.red },
  retry: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: c.accentDeep,
  },
  retryText: { fontSize: 15, fontWeight: "600", color: c.onAccent },
}));
