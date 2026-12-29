import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import type { Branch } from "../branches/api";
import { loadCatalog } from "../catalog/api";
import { normalizeVi } from "../catalog/search";
import { debounce } from "../lib/debounce";
import type { Tables } from "../lib/database.types";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { loadMovements, subscribeMovements } from "../stock/api";
import { localDate } from "../stock/ledger";
import {
  compareUsage,
  cupEstimate,
  periodDays,
  usageByItem,
  usageRows,
  type ItemUsage,
} from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Rise } from "../ui/entrance";
import { Loading } from "../ui/Loading";
import { PageHeader } from "../ui/PageHeader";
import { Segmented, Tabs } from "../ui/Segmented";
import { Text } from "../ui/Text";
import { Figures, SideFigure } from "./Figures";
import { num, shortDay } from "./format";
import { LoadError } from "./LoadError";
import { UsageCompare } from "./UsageCompare";
import { UsageDetail } from "./UsageDetail";
import { UsageTable } from "./UsageTable";

const PERIODS = [7, 14, 30];
const SIDE_BY_SIDE = 1200;

type Data = {
  groups: Tables<"item_groups">[];
  items: Tables<"items">[];
  usage: Map<string, ItemUsage>;
};

async function loadData(branchId: string): Promise<Data> {
  const [catalog, movements] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
  ]);
  return { ...catalog, usage: usageByItem(movements) };
}

function usedGroups(data: Data[]) {
  const names = new Map<string, Tables<"item_groups">>();
  for (const d of data)
    for (const g of [...d.groups].sort((a, b) => a.sort_order - b.sort_order))
      if (
        !names.has(normalizeVi(g.name)) &&
        d.items.some((i) => i.group_id === g.id && d.usage.has(i.id))
      )
        names.set(normalizeVi(g.name), g);
  return [...names.values()];
}

function lastUsedDay(data: Data[]) {
  let last = "";
  for (const d of data)
    for (const u of d.usage.values())
      for (const day of [...u.used.keys(), ...u.discarded.keys()])
        if (day > last) last = day;
  return last || localDate(new Date().toISOString());
}

export function UsageScreen({
  branchId,
  branches,
}: {
  branchId: string;
  branches: Branch[] | null;
}) {
  const [comparing, setComparing] = useState(false);
  const [length, setLength] = useState(7);
  const [groupName, setGroupName] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; data: Data[] } | null>(
    null
  );
  const [failed, setFailed] = useState(false);
  const width = useWindowDimensions().width;

  const key = (
    comparing && branches ? branches.map((b) => b.branch_id) : [branchId]
  ).join();
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    const data = await Promise.all(key.split(",").map(loadData)).catch(
      () => null
    );
    if (request !== latest.current) return;
    setFailed(!data);
    if (data) setLoaded({ key, data });
  }, [key]);

  useEffect(() => {
    setFailed(false);
    void load();
    const reload = debounce(() => void load());
    const stops = key.split(",").map((id) => subscribeMovements(id, reload));
    return () => {
      reload.cancel();
      stops.forEach((stop) => stop());
    };
  }, [key, load]);

  const data = loaded?.key === key ? loaded.data : null;
  const groups = useMemo(() => (data ? usedGroups(data) : []), [data]);
  const lastDay = useMemo(() => lastUsedDay(data ?? []), [data]);
  const days = useMemo(() => periodDays(lastDay, length), [lastDay, length]);
  const group = groups.find((g) => g.name === groupName) ?? groups[0];

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader
        title="Số liệu"
        sub={
          data && group
            ? `${comparing ? "Các quán" : "Lượng đã dùng"}, ${shortDay(days[0])} đến ${shortDay(lastDay)}`
            : undefined
        }
        right={
          <>
            {branches && branches.length > 1 ? (
              <Segmented
                label="Phạm vi"
                options={[
                  { key: false, label: "Quán này" },
                  { key: true, label: "So các quán" },
                ]}
                value={comparing}
                onChange={setComparing}
              />
            ) : null}
            <Segmented
              label="Số ngày"
              options={PERIODS.map((p) => ({ key: p, label: `${p} ngày` }))}
              value={length}
              onChange={setLength}
            />
          </>
        }
      />
      {failed ? (
        <LoadError
          text={
            data
              ? "Không tải được số mới, đang xem số cũ."
              : "Không tải được số liệu."
          }
          onRetry={() => void load()}
        />
      ) : null}
      {!data ? (
        failed ? null : (
          <Loading />
        )
      ) : !group ? (
        <Text style={styles.empty}>
          Chưa có số liệu. Cần Kiểm kho ít nhất hai ngày để tính lượng đã dùng.
        </Text>
      ) : comparing && branches ? (
        <Comparison
          data={data}
          branches={branches}
          groups={groups}
          group={group}
          onGroup={setGroupName}
          days={days}
          wide={width >= WIDE_LAYOUT}
        />
      ) : (
        <BranchUsage
          data={data[0]}
          groups={groups}
          group={group}
          onGroup={setGroupName}
          days={days}
          width={width}
        />
      )}
    </ScrollView>
  );
}

type Section = {
  groups: Tables<"item_groups">[];
  group: Tables<"item_groups">;
  onGroup: (name: string) => void;
  days: string[];
};

function BranchUsage({
  data,
  groups,
  group,
  onGroup,
  days,
  width,
}: Section & { data: Data; width: number }) {
  const [flag, setFlag] = useState<"out" | "waste" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const beside = width >= SIDE_BY_SIDE;

  const items = useMemo(
    () => new Map(data.items.map((i) => [i.id, i])),
    [data]
  );
  const rows = useMemo(
    () => usageRows(data.usage, [...items.keys()], days),
    [data, items, days]
  );
  const [cups, cupsBefore] = useMemo(() => {
    const before = periodDays(days[0], days.length + 1).slice(0, -1);
    return [days, before].map((d) => cupEstimate(data.usage, data.items, d));
  }, [data, days]);

  const flagged = {
    out: rows.filter((r) => r.emptyDays > 0),
    waste: rows.filter((r) => r.discarded > 0),
  };
  const active = flag && flagged[flag].length > 0 ? flag : null;
  const shown = active
    ? flagged[active]
    : rows.filter((r) => items.get(r.id)!.group_id === group.id);
  const top = [...shown].sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0];
  const current =
    shown.find((r) => r.id === picked) ?? (beside ? top : undefined);
  const detail = (id: string) => {
    const row = shown.find((r) => r.id === id)!;
    return (
      <UsageDetail
        key={id}
        row={row}
        item={items.get(id)!}
        usage={data.usage.get(id)!}
        days={days}
      />
    );
  };
  const choose = (id: string) =>
    setPicked(!beside && id === picked ? null : id);
  const figure = (key: "out" | "waste", label: string) => (
    <SideFigure
      value={flagged[key].length}
      label={label}
      on={active === key}
      onPress={() => setFlag(active === key ? null : key)}
    />
  );

  return (
    <>
      <Rise>
        <Figures
          label="Ước tính ly, mỗi cây 25 ly"
          value={cups}
          unit="ly"
          missing="Chưa đủ số"
          note={
            cups === null
              ? `Cần Kiểm kho món Ly đủ ${days.length} ngày`
              : `${num(Math.round(cups / days.length))} ly mỗi ngày${versus(cups, cupsBefore, days.length)}`
          }
        >
          {figure("out", "món từng hết hàng")}
          {figure("waste", "món phải bỏ vì hết hạn")}
        </Figures>
      </Rise>
      <Rise index={1}>
        <Tabs
          label="Nhóm"
          options={groups.map((g) => ({ key: g.name, label: g.name }))}
          value={active ? null : group.name}
          onChange={(name) => {
            setFlag(null);
            onGroup(name);
          }}
        />
      </Rise>
      {shown.length === 0 ? (
        <Text style={styles.empty}>
          Nhóm {group.name} không có số trong {days.length} ngày này.
        </Text>
      ) : (
        <View style={beside ? styles.columns : null}>
          <Rise index={2} style={[styles.panel, beside && styles.main]}>
            <UsageTable
              entries={shown.map((row) => ({ row, item: items.get(row.id)! }))}
              wide={width >= WIDE_LAYOUT}
              picked={current?.id ?? null}
              onPick={choose}
              detail={beside ? undefined : detail}
            />
          </Rise>
          {beside && current ? (
            <Rise index={3} style={[styles.panel, styles.aside]}>
              <Text style={styles.panelTitle}>
                {items.get(current.id)!.name}
              </Text>
              {detail(current.id)}
            </Rise>
          ) : null}
        </View>
      )}
    </>
  );
}

function versus(now: number, before: number | null, days: number) {
  if (!before) return "";
  const change = Math.round((now / before - 1) * 100);
  return change === 0
    ? `, bằng ${days} ngày trước đó`
    : `, ${change > 0 ? "tăng" : "giảm"} ${Math.abs(change)}% so với ${days} ngày trước đó`;
}

function Comparison({
  data,
  branches,
  groups,
  group,
  onGroup,
  days,
  wide,
}: Section & { data: Data[]; branches: Branch[]; wide: boolean }) {
  const rows = compareUsage(data, group.name, days);
  return (
    <>
      <Rise>
        <Tabs
          label="Nhóm"
          options={groups.map((g) => ({ key: g.name, label: g.name }))}
          value={group.name}
          onChange={onGroup}
        />
      </Rise>
      {rows.length === 0 ? (
        <Text style={styles.empty}>
          Nhóm {group.name} không có số trong {days.length} ngày này.
        </Text>
      ) : (
        <Rise index={1} style={styles.panel}>
          <Text style={styles.caption}>
            Trung bình mỗi ngày, quán dùng nhiều nhất in đậm
          </Text>
          <UsageCompare
            key={group.name}
            rows={rows}
            branches={branches}
            wide={wide}
          />
        </Rise>
      )}
    </>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16, gap: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  panel: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  main: { flex: 1, minWidth: 0 },
  aside: {
    position: "sticky" as "relative",
    top: 16,
    width: 380,
    padding: 16,
    gap: 8,
  },
  panelTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  caption: { padding: 16, fontSize: 13, color: c.muted },
  empty: { fontSize: 15, color: c.muted },
}));
