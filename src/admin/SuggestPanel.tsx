import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { loadCatalog } from "../catalog/api";
import { debounce } from "../lib/debounce";
import { loadOrders, subscribeOrders } from "../orders/api";
import { loadReceiptTimes } from "../orders/receivingApi";
import {
  replay,
  type Moment,
  type ReplayData,
  type Row,
} from "../orders/suggest";
import { loadMovements, subscribeMovements } from "../stock/api";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Choices } from "../ui/Choices";
import { Loading } from "../ui/Loading";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { Rise } from "../ui/entrance";

const DAYS_SHOWN = 7;

const num = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

async function loadData(branchId: string): Promise<ReplayData> {
  const [catalog, movements, orders, receipts] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
    loadOrders(branchId),
    loadReceiptTimes(branchId),
  ]);
  return { ...catalog, movements, ...orders, receipts };
}

export function SuggestPanel({ branchId }: { branchId: string }) {
  const [data, setData] = useState<ReplayData | null>(null);
  const [error, setError] = useState(false);
  const [pickedDay, setDay] = useState<string | null>(null);
  const [pickedGroup, setGroup] = useState<string | null>(null);

  const latest = useRef(0);
  const fetchData = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await loadData(branchId);
      if (request !== latest.current) return;
      setData(next);
      setError(false);
    } catch {
      if (request === latest.current) setError(true);
    }
  }, [branchId]);

  useEffect(() => {
    void fetchData();
    const reload = debounce(() => void fetchData());
    const unsubMovements = subscribeMovements(branchId, reload);
    const unsubOrders = subscribeOrders(branchId, reload);
    return () => {
      reload.cancel();
      unsubMovements();
      unsubOrders();
    };
  }, [branchId, fetchData]);

  const result = useMemo(() => (data ? replay(data) : null), [data]);

  if (error)
    return (
      <View style={styles.stack}>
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
  if (!data || !result) return <Loading />;
  if (result.moments.length === 0)
    return (
      <Text style={styles.muted}>
        Chưa có lần đặt hàng nào đủ số liệu. Cần Kiểm kho ít nhất 8 ngày và có
        đơn đã đặt trong 14 ngày gần đây.
      </Text>
    );

  const days = [...new Set(result.moments.map((m) => m.day))].slice(
    0,
    DAYS_SHOWN
  );
  const day = days.includes(pickedDay ?? "") ? pickedDay! : days[0];
  const ofDay = result.moments.filter((m) => m.day === day);
  const groups = data.groups.filter((g) =>
    ofDay.some((m) => m.groupId === g.id)
  );
  const group = groups.find((g) => g.id === pickedGroup) ?? groups[0];
  const moment = ofDay.find((m) => m.groupId === group.id)!;
  const { score } = result;

  return (
    <View style={styles.stack}>
      <Rise style={styles.panel}>
        <Text style={styles.title}>
          Nếu đặt theo đề xuất, {score.days} ngày tính tới{" "}
          {shortDay(score.lastDay)} ({score.items} món)
        </Text>
        <Line name="" suggested="Theo đề xuất" actual="Quán đã làm" head />
        <Line
          name="Cuối ngày hết sạch (mỗi món mỗi ngày tính 1)"
          suggested={num(score.suggested.stockouts)}
          actual={num(score.actual.stockouts)}
        />
        <Line
          name="Bỏ vì hết hạn"
          suggested={num(score.suggested.wasted)}
          actual={num(score.actual.wasted)}
        />
        <Line
          name="Tồn cuối ngày, trung bình"
          suggested={num(score.suggested.stock)}
          actual={num(score.actual.stock)}
        />
        <Text style={styles.muted}>
          Cột đề xuất là mô phỏng trên lượng đã dùng thật. Hàng quán bỏ chỉ được
          ghi từ khi có nút Bỏ, trước đó đang nằm trong lượng đã dùng. Chưa tính
          nhóm Đóng gói.
        </Text>
      </Rise>
      <Choices
        label="Ngày đặt"
        options={days.map((d) => ({ key: d, label: shortDay(d) }))}
        value={day}
        onChange={setDay}
      />
      <Choices
        label="Nhóm"
        options={groups.map((g) => ({ key: g.id, label: g.name }))}
        value={group.id}
        onChange={setGroup}
      />
      <MomentRows moment={moment} items={data.items} />
    </View>
  );
}

function Line({
  name,
  suggested,
  actual,
  head,
}: {
  name: string;
  suggested: string;
  actual: string;
  head?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineName}>{name}</Text>
      <Text style={head ? styles.headCell : styles.cell}>{suggested}</Text>
      <Text style={head ? styles.headCell : styles.cell}>{actual}</Text>
    </View>
  );
}

function reason(row: Row): string {
  return [
    `Còn ${num(row.have - row.incoming)}`,
    row.incoming > 0 ? `đang về ${num(row.incoming)}` : null,
    row.wasted > 0 ? `${num(row.wasted)} hết hạn trước khi dùng kịp` : null,
    `dùng ${num(row.rate)}/ngày`,
    row.capped
      ? row.shelfDays
        ? `giảm bớt vì hạn ${row.shelfDays} ngày`
        : "giảm bớt vì hạn dùng"
      : null,
    row.consider ? "cân nhắc: đặt mức nhỏ nhất cũng khó dùng kịp hạn" : null,
    row.estimated ? "hạn ước tính từ ngày nhận" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function MomentRows({
  moment,
  items,
}: {
  moment: Moment;
  items: ReplayData["items"];
}) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const shown = moment.rows.filter(
    (r) => r.qty > 0 || r.actual > 0 || r.consider
  );
  const quiet = moment.rows.length - shown.length;
  return (
    <View style={styles.panel}>
      <Text style={styles.title}>
        Lần đặt {shortDay(moment.day)}, hàng về sau {moment.lead} ngày
      </Text>
      <Line name="Món" suggested="Đề xuất" actual="Quán đặt" head />
      {shown.map((row) => {
        const item = byId.get(row.itemId)!;
        return (
          <View key={row.itemId} style={styles.entry}>
            <Line
              name={`${item.name} (${item.unit.toLowerCase()})`}
              suggested={num(row.qty)}
              actual={num(row.actual)}
            />
            <Text style={styles.muted}>{reason(row)}</Text>
          </View>
        );
      })}
      {quiet > 0 ? (
        <Text style={styles.muted}>
          {quiet} món khác: không đề xuất, quán cũng không đặt.
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  stack: { gap: 16 },
  panel: {
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
  },
  title: { fontSize: 18, fontWeight: "700", color: c.ink },
  line: { flexDirection: "row", gap: 8, alignItems: "baseline" },
  lineName: { flex: 1, fontSize: 15, fontWeight: "600", color: c.ink },
  cell: { width: 92, fontSize: 15, color: c.ink, textAlign: "right" },
  headCell: {
    width: 92,
    fontSize: 12,
    fontWeight: "700",
    color: c.muted,
    textAlign: "right",
  },
  entry: {
    gap: 2,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  muted: { fontSize: 14, color: c.muted },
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
