import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { loadCatalog } from "../catalog/api";
import { debounce } from "../lib/debounce";
import { useNow } from "../lib/useNow";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { loadOrders, subscribeOrders } from "../orders/api";
import { loadReceiptTimes } from "../orders/receivingApi";
import {
  forecast,
  type ForecastRow,
  type ReplayData,
  type Suggestion,
} from "../orders/suggest";
import { loadMovements, subscribeMovements } from "../stock/api";
import { addDuration } from "../stock/expiry";
import { stockDay } from "../stock/usage";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Rise } from "../ui/entrance";
import { Loading } from "../ui/Loading";
import { PageHeader } from "../ui/PageHeader";
import { Text } from "../ui/Text";
import { Figures, SideFigure } from "./Figures";
import { num, shortDay } from "./format";
import { LoadError } from "./LoadError";

const TWO_COLUMNS = 1200;
const DAY_NAMES = ["Hôm nay", "Mai", "Kia"];

async function loadData(branchId: string): Promise<ReplayData> {
  const [catalog, movements, orders, receipts] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
    loadOrders(branchId),
    loadReceiptTimes(branchId),
  ]);
  return { ...catalog, movements, ...orders, receipts };
}

export function SuggestScreen({ branchId }: { branchId: string }) {
  const [data, setData] = useState<ReplayData | null>(null);
  const [failed, setFailed] = useState(false);
  const width = useWindowDimensions().width;
  const today = stockDay(useNow());

  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    const next = await loadData(branchId).catch(() => null);
    if (request !== latest.current) return;
    setFailed(!next);
    if (next) setData(next);
  }, [branchId]);

  useEffect(() => {
    void load();
    const reload = debounce(() => void load());
    const stops = [
      subscribeMovements(branchId, reload),
      subscribeOrders(branchId, reload),
    ];
    return () => {
      reload.cancel();
      stops.forEach((stop) => stop());
    };
  }, [branchId, load]);

  const plan = useMemo(
    () => (data && today ? forecast(data, new Date().toISOString()) : null),
    [data, today]
  );
  const ordered = (day: number) =>
    plan?.rows.filter((r) => r.orders[day].qty > 0).length ?? 0;
  const items = new Map(data?.items.map((i) => [i.id, i]));
  const blocks =
    data && plan
      ? data.groups
          .map((g) => ({
            id: g.id,
            name: g.name,
            rows: plan.rows.filter((r) => r.groupId === g.id),
          }))
          .filter((g) => g.rows.length > 0)
      : [];

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader
        title="AI đặt hàng"
        sub="Đang chạy thử, nhân viên không thấy"
      />
      {failed ? (
        <LoadError
          text={
            plan
              ? "Không tải được số mới, đang xem số cũ."
              : "Không tải được số liệu."
          }
          onRetry={() => void load()}
        />
      ) : null}
      {!plan ? (
        failed ? null : (
          <Loading />
        )
      ) : blocks.length === 0 ? (
        <Text style={styles.empty}>
          Chưa đủ số để đoán. Cần Kiểm kho ít nhất 8 ngày.
        </Text>
      ) : (
        <>
          <Rise>
            <Figures
              label={`Cần đặt hôm nay, ${shortDay(plan.days[0])}`}
              value={ordered(0)}
              unit="món"
              note={
                plan.countedOn
                  ? `Tính từ lần Kiểm kho ${shortDay(plan.countedOn)}`
                  : "Chưa có lần Kiểm kho nào"
              }
            >
              <SideFigure
                value={ordered(1)}
                label={`món, mai ${shortDay(plan.days[1])}`}
              />
              <SideFigure
                value={ordered(2)}
                label={`món, ngày kia ${shortDay(plan.days[2])}`}
              />
            </Figures>
          </Rise>
          {(plan.countedOn ?? "") < addDuration(plan.days[0], -1, "day") ? (
            <Text style={styles.warn}>
              Hôm qua chưa Kiểm kho nên số đoán có thể lệch. Kiểm kho xong trang
              tự tính lại.
            </Text>
          ) : null}
          <View style={styles.columns}>
            {balance(blocks, width >= TWO_COLUMNS ? 2 : 1).map((column, c) => (
              <View key={c} style={styles.column}>
                {column.map((block, i) => (
                  <Rise
                    key={block.id}
                    index={1 + c + i * 2}
                    style={styles.panel}
                  >
                    <Block
                      name={block.name}
                      rows={block.rows}
                      items={items}
                      days={plan.days}
                      wide={width >= WIDE_LAYOUT}
                    />
                  </Rise>
                ))}
              </View>
            ))}
          </View>
          <Text style={styles.muted}>
            Mai và Kia đoán theo giả định quán đặt đúng số hôm nay. Chưa tính
            nhóm Đóng gói
            {plan.unknown > 0 ? `, ${plan.unknown} món chưa đủ số để đoán` : ""}
            .
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const needed = (row: ForecastRow) =>
  row.orders.some((o) => o.qty > 0 || o.consider);

function balance<T extends { rows: ForecastRow[] }>(
  blocks: T[],
  count: number
) {
  const columns = Array.from({ length: count }, () => ({
    size: 0,
    blocks: [] as T[],
  }));
  for (const block of blocks) {
    const shortest = columns.reduce((a, b) => (b.size < a.size ? b : a));
    shortest.blocks.push(block);
    shortest.size += 2 + block.rows.filter(needed).length;
  }
  return columns.map((c) => c.blocks);
}

function reason(row: ForecastRow): string {
  const [today] = row.orders;
  return [
    `Còn ${num(row.have)}`,
    row.incoming > 0 ? `đang về ${num(row.incoming)}` : "",
    `dùng ${num(row.rate)} mỗi ngày`,
    today.wasted > 0 ? `${num(today.wasted)} sẽ hết hạn` : "",
    today.capped
      ? row.shelfDays
        ? `đặt ít vì hạn ${row.shelfDays} ngày`
        : "đặt ít vì hạn ngắn"
      : "",
    row.estimated ? "hạn tính từ ngày nhận" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function Block({
  name,
  rows,
  items,
  days,
  wide,
}: {
  name: string;
  rows: ForecastRow[];
  items: Map<string, ReplayData["items"][number]>;
  days: string[];
  wide: boolean;
}) {
  const urgent = (row: ForecastRow) =>
    row.orders.findIndex((o) => o.qty > 0 || o.consider);
  const shown = rows.filter(needed).sort((a, b) => urgent(a) - urgent(b));
  const enough = rows.filter((r) => !needed(r));
  const later = wide ? styles.later : styles.laterNarrow;
  return (
    <>
      <View style={styles.head}>
        <Text style={[styles.title, styles.name]}>{name}</Text>
        {DAY_NAMES.map((label, i) => (
          <Text
            key={label}
            style={[styles.headText, i === 0 ? styles.today : later]}
          >
            {wide && i > 0 ? `${label} ${shortDay(days[i])}` : label}
          </Text>
        ))}
      </View>
      {shown.map((row) => {
        const item = items.get(row.itemId)!;
        const [today, ...next] = row.orders;
        return (
          <View key={row.itemId} style={styles.row}>
            <View style={styles.name}>
              <Text style={styles.itemName}>
                {item.name}{" "}
                <Text style={styles.unit}>{item.unit.toLowerCase()}</Text>
              </Text>
              <Text style={styles.reason}>{reason(row)}</Text>
            </View>
            <View
              style={[
                styles.today,
                styles.todayCell,
                today.qty > 0 && styles.todayOn,
              ]}
            >
              <Amount order={today} main />
            </View>
            {next.map((order, i) => (
              <View key={days[i + 1]} style={later}>
                <Amount order={order} />
              </View>
            ))}
          </View>
        );
      })}
      {enough.length > 0 ? (
        <Text style={styles.enough}>
          Đủ hàng: {enough.map((r) => items.get(r.itemId)!.name).join(", ")}
        </Text>
      ) : null}
    </>
  );
}

function Amount({ order, main }: { order: Suggestion; main?: boolean }) {
  if (order.qty > 0)
    return (
      <Text style={main ? styles.amount : styles.amountLater}>
        {num(order.qty)}
      </Text>
    );
  if (order.consider) return <Text style={styles.consider}>cân nhắc</Text>;
  return (
    <Text style={styles.none} accessibilityLabel="không đặt">
      –
    </Text>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16, gap: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  column: { flex: 1, minWidth: 0, gap: 16 },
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
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  name: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 15, fontWeight: "500", color: c.ink },
  reason: { fontSize: 12, lineHeight: 17, color: c.muted },
  today: { width: 88, textAlign: "center" },
  todayCell: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  todayOn: { backgroundColor: c.accentSoft },
  later: { width: 68, alignItems: "center", textAlign: "center" },
  laterNarrow: { width: 36, alignItems: "center", textAlign: "center" },
  amount: { fontSize: 20, fontWeight: "700", color: c.ink },
  unit: { fontSize: 13, fontWeight: "500", color: c.muted },
  amountLater: { fontSize: 14, color: c.muted },
  consider: { fontSize: 13, fontWeight: "600", color: c.amber },
  none: { fontSize: 14, color: c.muted },
  enough: { padding: 16, fontSize: 13, lineHeight: 19, color: c.muted },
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
