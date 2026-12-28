import { debounce } from "../lib/debounce";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, ScrollView, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { Loading } from "../ui/Loading";
import { useReduceMotion } from "../ui/motion";
import { loadCatalog } from "../catalog/api";
import type { ShelfLifeUnit, Tables } from "../lib/database.types";
import { discardStock, loadMovements, subscribeMovements } from "./api";
import { confirmAction } from "../ui/confirm";
import { useOnline } from "../lib/useOnline";
import { useSaveGuard } from "../lib/useSaveGuard";
import {
  daysLabel,
  expiryTabs,
  expiryTone,
  inUseExpiry,
  lotExpiry,
  rangeText,
  lotExpiryUnit,
  lotLabel,
} from "./expiry";
import { endInUse, loadInUse, subscribeInUse, type InUseRow } from "./inUseApi";
import { localDate, stockByItem, totalQty, type Lot } from "./ledger";
import { formatStockQty, round4 } from "./qty";

type Props = { branchId: string };

type Row = {
  key: string;
  item: Tables<"items">;
  from: string; // ngày khui, hoặc NSX/ngày vào kho của Lô
  until: string | null;
  unit: ShelfLifeUnit;
  inUseId?: string; // dòng Đang dùng thì có nút "Hết"
  label: "Khui" | "NSX" | "Vào kho";
  qty?: string; // số lượng của Lô
  lot?: Lot;
};

type Tab = "expired" | "soon" | "inUse";
const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: "expired", label: "Hết hạn", empty: "Không có món nào hết hạn." },
  {
    key: "soon",
    label: "Gần hết",
    empty: "Không có món nào sắp hết hạn.",
  },
  {
    key: "inUse",
    label: "Đang dùng",
    empty:
      "Chưa có món nào đang dùng. Ghi dùng món có hạn sau khui để theo dõi ở đây.",
  },
];

// Hạn dùng: 3 tab Hết hạn · Gần hết · Đang dùng. Mỗi dòng một món: ngày bắt đầu → ngày hết, số ngày còn lại.
export function ExpiryScreen({ branchId }: Props) {
  const [items, setItems] = useState<Tables<"items">[]>([]);
  const [movements, setMovements] = useState<Tables<"stock_movements">[]>([]);
  const [inUse, setInUse] = useState<InUseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [picked, setPicked] = useState<Tab | null>(null);
  const online = useOnline();
  const { saving, runSave } = useSaveGuard(online);
  const reduceMotion = useReduceMotion();
  const fade = useRef(new Animated.Value(1)).current;

  // Chỉ nhận kết quả của lần tải mới nhất; lần tải cũ về sau bị bỏ.
  const latestRequest = useRef(0);
  const fetchData = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const [catalog, movs, use] = await Promise.all([
        loadCatalog(branchId),
        loadMovements(branchId),
        loadInUse(branchId),
      ]);
      if (request !== latestRequest.current) return;
      setItems(catalog.items);
      setMovements(movs);
      setInUse(use);
      setError(false);
    } catch {
      if (request === latestRequest.current) setError(true);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    setLoading(true);
    void fetchData();
    const reload = debounce(() => void fetchData());
    const unsubMov = subscribeMovements(branchId, reload);
    const unsubUse = subscribeInUse(branchId, reload);
    return () => {
      reload.cancel();
      unsubMov();
      unsubUse();
    };
  }, [branchId, fetchData]);

  const today = localDate(new Date().toISOString());
  const lotsByItem = useMemo(() => stockByItem(movements), [movements]);

  const tabs = useMemo(() => {
    const itemsById = new Map(items.map((i) => [i.id, i]));
    const lots: Row[] = [];
    for (const item of items) {
      if (item.is_hidden) continue;
      for (const lot of lotsByItem.get(item.id) ?? []) {
        const until = lotExpiry(lot, item);
        const from = lot.mfgDate ?? lot.enteredOn;
        if (!until || !from) continue;
        lots.push({
          key: `${item.id}|${from}`,
          item,
          from,
          until,
          unit: lotExpiryUnit(lot, item),
          label: lot.mfgDate ? "NSX" : "Vào kho",
          qty: formatStockQty(item, lot.qty),
          lot,
        });
      }
    }
    const open: Row[] = inUse.flatMap((u) => {
      const item = itemsById.get(u.item_id);
      return item
        ? [
            {
              key: u.id,
              item,
              from: u.opened_on,
              until: inUseExpiry(u.opened_on, item),
              unit: item.shelf_life_after_open_unit,
              inUseId: u.id,
              label: "Khui",
            },
          ]
        : [];
    });
    return expiryTabs(lots, open, today);
  }, [items, lotsByItem, inUse, today]);

  const tab: Tab =
    picked ?? TABS.find((t) => tabs[t.key].length > 0)?.key ?? "expired";

  const pick = (next: Tab) => {
    if (next === tab) return;
    setPicked(next);
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: reduceMotion ? 120 : 200,
      useNativeDriver: true,
    }).start();
  };

  const end = async (id: string) => {
    const { error: err } = await endInUse(id);
    setMessage(err);
    if (!err) void fetchData();
  };

  const askDiscard = (item: Tables<"items">, lot: Lot) =>
    confirmAction({
      title: `Bỏ ${formatStockQty(item, lot.qty)} ${item.name}?`,
      message: `Trừ khỏi Lô "${lotLabel(lot, item)}" và ghi là bỏ vì hết hạn. Chỉ bấm khi đã đem bỏ thật.`,
      confirmText: "Bỏ",
      destructive: true,
      onConfirm: () =>
        void runSave(async () => {
          const { error: err } = await discardStock(
            item.id,
            lot.qty,
            lot.mfgDate,
            lot.mfgDate ? null : (lot.enteredOn ?? null)
          );
          setMessage(err);
          if (!err) await fetchData();
        }),
    });

  if (loading) return <Loading />;
  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Không tải được dữ liệu.</Text>
        <Pressable style={styles.button} onPress={() => void fetchData()}>
          <Text style={styles.buttonText}>Thử lại</Text>
        </Pressable>
      </View>
    );

  const rows = tabs[tab];
  const current = TABS.find((t) => t.key === tab);

  return (
    <View style={styles.screen}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable
              key={t.key}
              style={[styles.tab, on && styles.tabOn]}
              onPress={() => pick(t.key)}
              accessibilityRole="tab"
              aria-selected={on}
            >
              <Text
                style={[styles.tabText, on && styles.tabTextOn]}
                numberOfLines={1}
              >
                {t.label} {tabs[t.key].length}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {message ? <Text style={styles.errorText}>{message}</Text> : null}
      <Animated.View
        style={[
          styles.fill,
          {
            opacity: fade,
            transform: reduceMotion
              ? []
              : [
                  {
                    translateY: fade.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
          },
        ]}
      >
        <ScrollView contentContainerStyle={styles.list}>
          {rows.length === 0 ? (
            <Text style={styles.empty}>{current?.empty}</Text>
          ) : (
            rows.map((r) => {
              const tone = expiryTone(r.until, r.unit, today);
              // Món ghi theo %: phần lẻ của tồn kho là phần còn lại của đơn vị đang dùng.
              const stock = totalQty(lotsByItem.get(r.item.id) ?? []);
              const rest = round4(stock - Math.floor(stock));
              return (
                <View key={r.key} style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.name} numberOfLines={2}>
                      {r.item.name}
                    </Text>
                    <Text style={styles.meta}>
                      {r.label} {r.until ? rangeText(r.from, r.until) : r.from}
                      {r.qty ? ` · ${r.qty}` : ""}
                      {r.inUseId && r.item.record_by_percent && rest > 0
                        ? ` · còn ${Math.round(rest * 100)}%`
                        : ""}
                    </Text>
                  </View>
                  {r.until ? (
                    <Text
                      style={[
                        styles.chip,
                        tone === "red" && styles.chipRed,
                        tone === "amber" && styles.chipAmber,
                      ]}
                    >
                      {daysLabel(r.until, today)}
                    </Text>
                  ) : null}
                  {r.inUseId ? (
                    <Pressable
                      style={styles.endButton}
                      onPress={() => void end(r.inUseId!)}
                      accessibilityRole="button"
                      accessibilityLabel={`Hết ${r.item.name}`}
                    >
                      <Text style={styles.endText}>Hết</Text>
                    </Pressable>
                  ) : null}
                  {tab === "expired" && r.lot ? (
                    <Pressable
                      style={[
                        styles.endButton,
                        (!online || saving) && styles.endOff,
                      ]}
                      disabled={!online || saving}
                      onPress={() => askDiscard(r.item, r.lot!)}
                      accessibilityRole="button"
                      accessibilityLabel={`Bỏ ${r.item.name} ${r.label} ${r.from}`}
                    >
                      <Text style={styles.endText}>Bỏ</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  screen: { flex: 1 },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  tabs: { flexDirection: "row", gap: 8, padding: 16, paddingBottom: 8 },
  tab: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    borderRadius: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  tabText: { fontSize: 14, fontWeight: "600", color: c.ink },
  tabTextOn: { color: c.onAccent },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  empty: { fontSize: 15, color: c.muted, paddingVertical: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "600", color: c.ink },
  meta: { fontSize: 14, color: c.muted },
  chip: {
    fontSize: 13,
    fontWeight: "600",
    color: c.muted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  chipRed: { color: c.red, backgroundColor: c.redSoft },
  chipAmber: { color: c.amber, backgroundColor: c.amberSoft },
  endButton: {
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: "center",
  },
  endOff: { opacity: 0.5 },
  endText: { color: c.accentDeep, fontWeight: "600", fontSize: 15 },
  errorText: {
    color: c.red,
    fontWeight: "600",
    paddingHorizontal: 16,
    fontSize: 15,
  },
  button: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    minHeight: 44,
    justifyContent: "center",
  },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
}));
