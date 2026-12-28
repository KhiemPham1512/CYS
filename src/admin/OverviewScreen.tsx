import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import type { Branch } from "../branches/api";
import { debounce } from "../lib/debounce";
import type { Tables } from "../lib/database.types";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { addDuration, daysLabel, formatDayMonth } from "../stock/expiry";
import { localDate } from "../stock/ledger";
import { formatItemQty } from "../stock/qty";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Choices } from "../ui/Choices";
import { Grow, Rise, useCountUp } from "../ui/entrance";
import { Loading } from "../ui/Loading";
import { PageHeader } from "../ui/PageHeader";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import {
  afterLoad,
  branchOverview,
  expiryList,
  LATE_DAYS,
  pagePhase,
  sortByUrgency,
  UPCOMING_DAYS,
  waitingList,
  type BranchOverview,
  type Loaded,
  type Waiting,
} from "./overview";
import {
  loadOverview,
  subscribeOverview,
  type OverviewData,
} from "./overviewApi";

const SIDE_BY_SIDE = 1200;
const CHART_HEIGHT = 120;

type StatView = "wait" | "late" | "expired" | "soon";
type Kind = "all" | Waiting["kind"];
type BranchView = BranchOverview & {
  id: string;
  name: string;
  items: Map<string, Tables<"items">>;
};

const STATS: { key: StatView; label: string; tone?: "red" | "amber" }[] = [
  { key: "wait", label: "Đang chờ nhà cung cấp" },
  { key: "late", label: `Chờ quá ${LATE_DAYS} ngày`, tone: "amber" },
  { key: "expired", label: "Quá hạn", tone: "red" },
  { key: "soon", label: "Gần hết hạn", tone: "amber" },
];

const TITLES: Record<StatView, string> = {
  wait: "Chờ nhà cung cấp",
  late: `Chờ quá ${LATE_DAYS} ngày`,
  expired: "Quá hạn",
  soon: "Gần hết hạn",
};

const EMPTY: Record<StatView, string> = {
  wait: "Không còn lần thiếu hay hư nào đang chờ.",
  late: `Không có lần nào chờ quá ${LATE_DAYS} ngày.`,
  expired: "Không có Lô nào quá hạn.",
  soon: "Không có Lô nào gần hết hạn.",
};

export function OverviewScreen({ branches }: { branches: Branch[] }) {
  const [loaded, setLoaded] = useState<Record<string, Loaded<OverviewData>>>(
    {}
  );
  const [view, setView] = useState<StatView>("wait");
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>("all");
  const [open, setOpen] = useState<string | null>(null);
  const width = useWindowDimensions().width;
  const wide = width >= WIDE_LAYOUT;

  const latest = useRef<Record<string, number>>({});
  const load = useCallback(async (id: string) => {
    const request = (latest.current[id] ?? 0) + 1;
    latest.current[id] = request;
    const data = await loadOverview(id).catch(() => null);
    if (latest.current[id] === request)
      setLoaded((p) => ({ ...p, [id]: afterLoad(p[id], data) }));
  }, []);

  useEffect(() => {
    const stops = branches.map(({ branch_id }) => {
      void load(branch_id);
      const reload = debounce(() => void load(branch_id));
      const unsubscribe = subscribeOverview(branch_id, reload);
      return () => {
        reload.cancel();
        unsubscribe();
      };
    });
    return () => stops.forEach((stop) => stop());
  }, [branches, load]);

  const today = localDate(new Date().toISOString());
  const ready = useMemo(
    () =>
      sortByUrgency(
        branches.flatMap((b): BranchView[] => {
          const state = loaded[b.branch_id];
          if (state?.status !== "ok") return [];
          return [
            {
              id: b.branch_id,
              name: b.branch_name,
              items: new Map(state.data.items.map((i) => [i.id, i])),
              ...branchOverview(state.data, today),
            },
          ];
        })
      ),
    [branches, loaded, today]
  );
  const names = useMemo(
    () =>
      new Map(
        Object.values(loaded).flatMap((s) =>
          s.status === "ok" ? [...s.data.names] : []
        )
      ),
    [loaded]
  );
  const unloaded = branches.filter((b) => loaded[b.branch_id]?.status !== "ok");
  const stale = branches.filter((b) => {
    const state = loaded[b.branch_id];
    return state?.status === "ok" && state.stale;
  });
  const phase = pagePhase(
    branches.map((b) => b.branch_id),
    loaded
  );

  if (phase === "loading")
    return (
      <View style={styles.page}>
        <PageHeader title="Tổng quan" />
        <Loading />
      </View>
    );

  const retry = (id: string) => {
    setLoaded((p) => ({ ...p, [id]: { status: "loading" } }));
    void load(id);
  };
  const failedCards = unloaded.map((b) => (
    <View key={b.branch_id} style={[styles.card, styles.branchSlot]}>
      <Text style={styles.cardTitle}>{b.branch_name}</Text>
      {loaded[b.branch_id]?.status === "loading" ? (
        <Text style={styles.muted}>Đang tải lại…</Text>
      ) : (
        <>
          <Text style={styles.muted}>Không tải được số liệu quán này.</Text>
          <Pressable
            style={styles.retry}
            accessibilityRole="button"
            accessibilityLabel={`Thử lại ${b.branch_name}`}
            onPress={() => retry(b.branch_id)}
          >
            <Text style={styles.retryText}>Thử lại</Text>
          </Pressable>
        </>
      )}
    </View>
  ));

  if (phase === "failed")
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <PageHeader title="Tổng quan" />
        <View style={styles.wrap}>{failedCards}</View>
      </ScrollView>
    );

  const selected = ready.find((b) => b.id === picked) ?? null;
  const scope = selected ? [selected] : ready;
  const total = (count: (b: BranchView) => number) =>
    scope.reduce((sum, b) => sum + count(b), 0);
  const counts: Record<StatView, number> = {
    wait: total((b) => b.waiting.length),
    late: total((b) => b.late),
    expired: total((b) => b.expired.length),
    soon: total((b) => b.soon.length),
  };
  const upcoming = Array.from({ length: UPCOMING_DAYS }, (_, i) =>
    total((b) => b.upcoming[i])
  );

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader title="Tổng quan" />
      {unloaded.length > 0 ? (
        <Text style={styles.error}>Số liệu chưa gồm quán tải lỗi.</Text>
      ) : null}
      {stale.length > 0 ? (
        <Text style={styles.error}>
          Chưa cập nhật được số liệu mới của{" "}
          {stale.map((b) => b.branch_name).join(", ")}. Mở lại trang để tải lại.
        </Text>
      ) : null}
      <View style={styles.wrap} accessibilityRole="radiogroup">
        {STATS.map((stat, i) => (
          <Rise
            key={stat.key}
            index={i}
            style={[styles.statSlot, !wide && styles.halfSlot]}
          >
            <Stat
              {...stat}
              value={counts[stat.key]}
              on={view === stat.key}
              onPress={() => setView(stat.key)}
            />
          </Rise>
        ))}
      </View>

      <View style={styles.wrap}>
        {ready.map((branch, i) => (
          <Rise key={branch.id} index={i + 4} style={styles.branchSlot}>
            <BranchCard
              branch={branch}
              today={today}
              on={selected?.id === branch.id}
              onPress={() =>
                setPicked(selected?.id === branch.id ? null : branch.id)
              }
            />
          </Rise>
        ))}
        {failedCards}
      </View>

      <View style={width >= SIDE_BY_SIDE ? styles.columns : styles.stack}>
        <Rise index={6} style={[styles.panel, styles.listPanel]}>
          <View style={styles.panelHead}>
            <Text style={styles.panelTitle}>
              {TITLES[view]}
              {selected ? ` · ${selected.name}` : ""}
            </Text>
            {view === "wait" || view === "late" ? (
              <Choices<Kind>
                label="Lọc theo loại"
                options={[
                  { key: "all", label: "Cả hai" },
                  { key: "short", label: "Thiếu" },
                  { key: "damaged", label: "Hư" },
                ]}
                value={kind}
                onChange={setKind}
              />
            ) : null}
          </View>
          {view === "wait" || view === "late" ? (
            <WaitingRows
              rows={waitingList(ready, {
                branchId: selected?.id,
                kind: kind === "all" ? null : kind,
                late: view === "late",
              })}
              names={names}
              wide={wide}
              open={open}
              onToggle={(id) => setOpen(open === id ? null : id)}
              empty={EMPTY[view]}
            />
          ) : (
            <ExpiryRows
              rows={expiryList(ready, view, selected?.id ?? null)}
              today={today}
              tone={view === "expired" ? "red" : "amber"}
              empty={EMPTY[view]}
            />
          )}
        </Rise>
        <Rise index={7} style={[styles.panel, styles.chartPanel]}>
          <View style={styles.panelHead}>
            <Text style={styles.panelTitle}>Hết hạn 7 ngày tới</Text>
            <Text style={styles.muted}>số Lô mỗi ngày</Text>
          </View>
          <Upcoming counts={upcoming} today={today} />
        </Rise>
      </View>
    </ScrollView>
  );
}

function Stat({
  label,
  tone,
  value,
  on,
  onPress,
}: {
  label: string;
  tone?: "red" | "amber";
  value: number;
  on: boolean;
  onPress: () => void;
}) {
  const shown = useCountUp(value);
  return (
    <Pressable
      style={(state) => {
        const { pressed, hovered } = state as {
          pressed: boolean;
          hovered?: boolean;
        };
        return [
          styles.card,
          styles.fillSlot,
          hovered && styles.hover,
          on && styles.cardOn,
          pressed && styles.pressed,
        ];
      }}
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
    >
      <Text
        style={[
          styles.statValue,
          tone === "red" && styles.red,
          tone === "amber" && styles.amber,
        ]}
      >
        {shown}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

function urgentLines(branch: BranchView, today: string): string[] {
  const name = (id: string) => branch.items.get(id)?.name ?? "?";
  const dated = (rows: BranchView["expired"]) =>
    rows
      .slice(0, 2)
      .map(
        (r) => `${r.item.name}: ${daysLabel(r.until!, today).toLowerCase()}`
      );
  if (branch.expired.length > 0) return dated(branch.expired);
  const oldest = branch.waiting[0];
  if (oldest) return [`${name(oldest.itemId)}: chờ ${oldest.days} ngày`];
  return dated(branch.soon);
}

function BranchCard({
  branch,
  today,
  on,
  onPress,
}: {
  branch: BranchView;
  today: string;
  on: boolean;
  onPress: () => void;
}) {
  const lines = urgentLines(branch, today);
  return (
    <Pressable
      style={(state) => {
        const { pressed, hovered } = state as {
          pressed: boolean;
          hovered?: boolean;
        };
        return [
          styles.card,
          styles.fillSlot,
          hovered && styles.hover,
          on && styles.cardOn,
          pressed && styles.pressed,
        ];
      }}
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityLabel={`Chỉ xem ${branch.name}`}
      onPress={onPress}
    >
      <Text style={styles.cardTitle}>{branch.name}</Text>
      <View style={styles.tags}>
        {branch.expired.length > 0 ? (
          <Tag tone="red" text={`${branch.expired.length} quá hạn`} />
        ) : null}
        {branch.soon.length > 0 ? (
          <Tag tone="amber" text={`${branch.soon.length} gần hết hạn`} />
        ) : null}
        {branch.waiting.length > 0 ? (
          <Tag
            text={`${branch.waiting.length} đang chờ${branch.late ? `, ${branch.late} quá ${LATE_DAYS} ngày` : ""}`}
          />
        ) : null}
      </View>
      <Text style={styles.muted}>
        {lines.length > 0 ? lines.join("\n") : "Không có việc gấp"}
      </Text>
    </Pressable>
  );
}

function Tag({ text, tone }: { text: string; tone?: "red" | "amber" }) {
  return (
    <View
      style={[
        styles.tag,
        tone === "red" && styles.tagRed,
        tone === "amber" && styles.tagAmber,
      ]}
    >
      <Text
        style={[
          styles.tagText,
          tone === "red" && styles.red,
          tone === "amber" && styles.amber,
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

function WaitingRows({
  rows,
  names,
  wide,
  open,
  onToggle,
  empty,
}: {
  rows: { branch: BranchView; entry: Waiting }[];
  names: Map<string, string>;
  wide: boolean;
  open: string | null;
  onToggle: (id: string) => void;
  empty: string;
}) {
  if (rows.length === 0) return <Text style={styles.emptyRow}>{empty}</Text>;
  const day = (iso: string) => formatDayMonth(localDate(iso));
  const who = (id: string) => names.get(id) ?? "Không rõ người ghi";
  return (
    <View>
      {wide ? (
        <View style={[styles.row, styles.tableHead]}>
          <Text style={[styles.cellKind, styles.headText]}>Loại, quán</Text>
          <Text style={[styles.cellName, styles.headText]}>Món, lý do</Text>
          <Text style={[styles.cellNum, styles.headText]}>Còn chờ</Text>
          <Text style={[styles.cellNum, styles.headText]}>Đã chờ</Text>
        </View>
      ) : null}
      {rows.map(({ branch, entry }) => {
        const item = branch.items.get(entry.itemId);
        const word = entry.kind === "short" ? "Thiếu" : "Hư";
        const expanded = open === entry.id;
        return (
          <View key={entry.id}>
            <Pressable
              style={[styles.row, !wide && styles.rowNarrow]}
              accessibilityRole="button"
              aria-expanded={expanded}
              onPress={() => onToggle(entry.id)}
            >
              <View style={wide ? styles.cellKind : styles.cellKindNarrow}>
                <Tag
                  tone={entry.kind === "short" ? "amber" : "red"}
                  text={word}
                />
                <Text style={styles.muted}>{branch.name}</Text>
              </View>
              <View style={wide ? styles.cellName : styles.cellNameNarrow}>
                <Text style={styles.name}>{item?.name ?? "?"}</Text>
                <Text style={styles.muted}>
                  {entry.reason ?? "Chưa ghi lý do"}
                </Text>
              </View>
              <View style={styles.cellNum}>
                <Text style={[styles.name, styles.right]}>
                  Còn {formatItemQty(item, entry.qty)}
                </Text>
                <Text style={[styles.muted, styles.right]}>
                  trên {formatItemQty(item, entry.total)}
                </Text>
              </View>
              <View style={styles.cellNum}>
                <Text style={[styles.value, styles.right]}>
                  {entry.days} ngày
                </Text>
                <Text style={[styles.muted, styles.right]}>
                  từ {day(entry.createdAt)}
                </Text>
              </View>
            </Pressable>
            {expanded ? (
              <View style={[styles.history, wide && styles.historyWide]}>
                <Text style={styles.muted}>
                  {day(entry.createdAt)}: {who(entry.createdBy)} ghi{" "}
                  {word.toLowerCase()} {formatItemQty(item, entry.total)}
                </Text>
                {entry.settled.length === 0 ? (
                  <Text style={styles.muted}>Chưa nhận bù lần nào.</Text>
                ) : (
                  entry.settled.map((s, i) => (
                    <Text key={i} style={styles.muted}>
                      {day(s.at)}: nhận bù {formatItemQty(item, s.qty)},{" "}
                      {who(s.by)} ghi
                    </Text>
                  ))
                )}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ExpiryRows({
  rows,
  today,
  tone,
  empty,
}: {
  rows: { branch: BranchView; row: BranchView["expired"][number] }[];
  today: string;
  tone: "red" | "amber";
  empty: string;
}) {
  if (rows.length === 0) return <Text style={styles.emptyRow}>{empty}</Text>;
  return (
    <View>
      {rows.map(({ branch, row }) => (
        <View
          key={`${branch.id}|${row.key}`}
          style={[styles.row, styles.rowNarrow]}
        >
          <View style={styles.cellKind}>
            <Tag tone={tone} text={daysLabel(row.until!, today)} />
          </View>
          <View style={styles.cellNameNarrow}>
            <Text style={styles.name}>{row.item.name}</Text>
            <Text style={styles.muted}>{branch.name}</Text>
          </View>
          <View style={styles.cellNum}>
            <Text style={[styles.value, styles.right]}>
              {row.qty ?? "đang dùng"}
            </Text>
            <Text style={[styles.muted, styles.right]}>
              {row.label} {formatDayMonth(row.from)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Upcoming({ counts, today }: { counts: number[]; today: string }) {
  const most = Math.max(1, ...counts);
  return (
    <View style={styles.plot}>
      {counts.map((count, i) => {
        const label =
          i === 0 ? "nay" : formatDayMonth(addDuration(today, i, "day"));
        return (
          <View
            key={label}
            style={styles.column}
            accessible
            accessibilityLabel={`${label}: ${count} Lô hết hạn`}
          >
            <Text style={styles.barValue}>{count}</Text>
            <Grow
              index={i}
              style={[styles.bar, { height: (count / most) * CHART_HEIGHT }]}
            />
            <Text style={styles.axis} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16, gap: 16, width: "100%", maxWidth: 1240 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stack: { gap: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  statSlot: { flexGrow: 1, flexBasis: 180 },
  halfSlot: { flexBasis: "45%" },
  branchSlot: { flexGrow: 1, flexBasis: 250, maxWidth: 420 },
  fillSlot: { flexGrow: 1 },
  card: {
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  cardOn: { borderColor: c.accentDeep, backgroundColor: c.accentSoft },
  hover: { borderColor: c.accent },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  cardTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  statValue: {
    fontSize: 34,
    fontWeight: "700",
    color: c.ink,
    fontVariant: ["tabular-nums"],
  },
  statLabel: { fontSize: 15, color: c.ink },
  red: { color: c.red },
  amber: { color: c.amber },
  muted: { fontSize: 13, color: c.muted },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    alignSelf: "flex-start",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: c.accentSoft,
  },
  tagRed: { backgroundColor: c.redSoft },
  tagAmber: { backgroundColor: c.amberSoft },
  tagText: { fontSize: 13, fontWeight: "600", color: c.accentDeep },
  panel: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
    overflow: "hidden",
  },
  listPanel: { flexGrow: 2, flexShrink: 1, flexBasis: "auto" },
  chartPanel: { flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 280 },
  panelHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: 16,
  },
  panelTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  rowNarrow: { flexWrap: "wrap" },
  tableHead: { backgroundColor: c.accentSoft, paddingVertical: 8 },
  headText: {
    fontSize: 11,
    fontWeight: "700",
    color: c.ink,
    textTransform: "uppercase",
  },
  cellKind: { width: 120, gap: 4 },
  cellKindNarrow: { flexBasis: "100%", flexDirection: "row", gap: 8 },
  cellName: { flex: 1, minWidth: 0 },
  cellNameNarrow: { flex: 1, minWidth: 120 },
  cellNum: { minWidth: 96 },
  right: { textAlign: "right" },
  name: { fontSize: 15, fontWeight: "600", color: c.ink },
  value: { fontSize: 15, color: c.ink },
  history: {
    gap: 2,
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 8,
    backgroundColor: c.bg,
  },
  historyWide: { paddingLeft: 148 },
  emptyRow: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: c.line,
    fontSize: 15,
    color: c.muted,
  },
  plot: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  column: { flex: 1, alignItems: "center", gap: 4 },
  barValue: { fontSize: 13, fontWeight: "700", color: c.ink },
  bar: {
    width: "100%",
    maxWidth: 28,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: c.accentDeep,
  },
  axis: { fontSize: 11, color: c.muted },
  error: { fontSize: 15, fontWeight: "600", color: c.red },
  retry: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
  },
  retryText: { fontSize: 15, fontWeight: "600", color: c.accentDeep },
}));
