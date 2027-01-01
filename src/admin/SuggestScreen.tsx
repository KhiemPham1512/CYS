import { useMemo, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { loadCatalog } from "../catalog/api";
import { useNow } from "../lib/useNow";
import { loadOrderHistory, subscribeOrders } from "../orders/api";
import { SuggestBlock } from "../orders/SuggestBlock";
import {
  countWarning,
  GUESS_NOTE,
  planDays,
  restNote,
  suggestGroups,
  suggestSize,
  type SuggestGroup,
} from "../orders/suggestText";
import type { SuggestData } from "../orders/SuggestSheet";
import { forecast } from "../orders/suggest";
import { loadMovements, subscribeMovements } from "../stock/api";
import { stockDay } from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Rise } from "../ui/entrance";
import { Loading } from "../ui/Loading";
import { PageHeader } from "../ui/PageHeader";
import { Segmented } from "../ui/Segmented";
import { Text } from "../ui/Text";
import { Figures, SideFigure } from "./Figures";
import { shortDay } from "./format";
import { LoadError } from "./LoadError";
import { useLive } from "./useLive";

const TWO_COLUMNS = 1200;

async function loadData(branchId: string): Promise<SuggestData> {
  const [catalog, movements, history] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
    loadOrderHistory(branchId),
  ]);
  return { ...catalog, movements, ...history };
}

const subscribe = (branchId: string, onChange: () => void) => [
  subscribeMovements(branchId, onChange),
  subscribeOrders(branchId, onChange),
];

export function SuggestScreen({ branchId }: { branchId: string }) {
  const { data, failed, reload } = useLive(branchId, loadData, subscribe);
  const width = useWindowDimensions().width;
  const today = stockDay(useNow());
  const [ahead, setAhead] = useState(0);

  const plan = useMemo(
    () => (data && today ? forecast(data, new Date().toISOString()) : null),
    [data, today]
  );
  const items = useMemo(
    () => new Map(data?.items.map((i) => [i.id, i])),
    [data]
  );
  const days = plan ? planDays(plan) : [];
  const shown = days[ahead];
  const groups = data && shown ? suggestGroups(shown, data.groups) : [];
  const warning = plan ? countWarning(plan, items) : null;
  const rest = plan && shown ? restNote(plan, shown) : null;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader
        title="AI đặt hàng"
        sub="Cùng số với nút AI ở màn Đặt hàng trong app"
      />
      {failed ? (
        <LoadError stale={!!plan} onRetry={() => void reload()} />
      ) : null}
      {!plan ? (
        failed ? null : (
          <Loading />
        )
      ) : groups.length === 0 ? (
        <Text style={styles.empty}>
          Chưa đủ số để đoán. Cần Kiểm kho ít nhất 8 ngày.
        </Text>
      ) : (
        <>
          <Segmented
            label="Ngày đề xuất"
            options={days.map((d, i) => ({ key: i, label: d.name }))}
            value={ahead}
            onChange={setAhead}
          />
          <Rise>
            <Figures
              label={`${ahead > 0 ? "Đoán cần đặt ngày" : "Cần đặt hôm nay,"} ${shortDay(shown.day)}`}
              value={shown.rows.filter((r) => r.qty > 0).length}
              unit="món"
              note={
                plan.countedOn
                  ? `Tính từ lần Kiểm kho ${shortDay(plan.countedOn)}`
                  : "Chưa có lần Kiểm kho nào"
              }
            >
              <SideFigure
                value={shown.rows.filter((r) => r.learned !== 0).length}
                label="món đã chỉnh theo thói quen đặt của quán"
              />
            </Figures>
          </Rise>
          {rest ? <Text style={styles.warn}>{rest}</Text> : null}
          {warning ? <Text style={styles.warn}>{warning}</Text> : null}
          <View style={styles.columns}>
            {balance(rest ? [] : groups, width >= TWO_COLUMNS ? 2 : 1).map(
              (column, c) => (
                <View key={c} style={styles.column}>
                  {column.map((group, i) => (
                    <Rise key={group.id} index={1 + c + i * 2}>
                      <SuggestBlock
                        group={group}
                        items={items}
                        day={plan.day}
                      />
                    </Rise>
                  ))}
                </View>
              )
            )}
          </View>
          <Text style={styles.muted}>
            {ahead > 0 ? `${GUESS_NOTE} ` : ""}Chưa tính nhóm Đóng gói
            {plan.unknown > 0 ? `, ${plan.unknown} món chưa đủ số để đoán` : ""}
            .
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function balance(groups: SuggestGroup[], count: number) {
  const columns = Array.from({ length: count }, () => ({
    size: 0,
    groups: [] as SuggestGroup[],
  }));
  for (const group of groups) {
    const shortest = columns.reduce((a, b) => (b.size < a.size ? b : a));
    shortest.groups.push(group);
    shortest.size += suggestSize(group);
  }
  return columns.map((c) => c.groups);
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16, gap: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  column: { flex: 1, minWidth: 0, gap: 16 },
  empty: { fontSize: 15, color: c.muted },
  muted: { fontSize: 13, color: c.muted },
  warn: {
    padding: 12,
    borderRadius: 8,
    fontSize: 14,
    fontWeight: "600",
    color: c.amber,
    backgroundColor: c.amberSoft,
    overflow: "hidden",
  },
}));
