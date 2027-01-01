import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { debounce } from "../lib/debounce";
import { ScrollView, StyleSheet, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { SearchInput } from "../ui/SearchInput";
import { TextInput } from "../ui/TextInput";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { Loading } from "../ui/Loading";
import { loadCatalog } from "../catalog/api";
import { matchesQuery } from "../catalog/search";
import { compareItems } from "../catalog/sections";
import type { Tables } from "../lib/database.types";
import { openInUse } from "./inUseApi";
import { inUseNotice, tracksInUse } from "./expiry";
import { useOnline } from "../lib/useOnline";
import { serialQueue } from "../lib/serialQueue";
import {
  changeUse,
  type WriteResult,
  loadMovements,
  saveUses,
  subscribeMovements,
} from "./api";
import {
  latestQtyText,
  myLastUses,
  stockByItem,
  totalQty,
  usageCounts,
} from "./ledger";
import { formatStockQty, parseQty, qtyOptsOf, round4 } from "./qty";
import { ShiftButton } from "../shift/ShiftChat";
import { Glyph } from "../ui/icons";
import { Toast } from "../ui/Toast";
import { useTheme } from "../theme/ThemeContext";

type Props = { branchId: string; userId: string; isAdmin: boolean };

export function UseScreen({ branchId, userId, isAdmin }: Props) {
  const { palette } = useTheme();
  const online = useOnline();
  const [items, setItems] = useState<Tables<"items">[]>([]);
  const [groupOrder, setGroupOrder] = useState<Map<string, number>>(new Map());
  const [movements, setMovements] = useState<Tables<"stock_movements">[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // Thứ tự món chốt một lần khi mở màn, không xếp lại khi vừa bấm −, tránh món nhảy lên đầu lúc đang chỉnh.
  const [order, setOrder] = useState<Map<string, number> | null>(null);
  const busy = useRef(false); // chống bấm đôi nút Lưu trước khi state kịp cập nhật
  const latestMovements = useRef(movements);
  latestMovements.current = movements;
  const [enqueue] = useState(serialQueue);
  const [quickPending, setQuickPending] = useState<Record<string, number>>({}); // số lệnh −/+ đang chờ, theo món
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string[] | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const fetchData = useCallback(async () => {
    setError(false);
    try {
      const [catalog, movs] = await Promise.all([
        loadCatalog(branchId),
        loadMovements(branchId),
      ]);
      setItems(catalog.items);
      setGroupOrder(new Map(catalog.groups.map((g) => [g.id, g.sort_order])));
      setMovements(movs);
      setOrder((prev) => prev ?? usageCounts(movs, userId));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [branchId, userId]);

  // Realtime chỉ cần sổ, không tải lại Danh mục/email. Chỉ nhận kết quả của lần tải mới nhất:
  // applyRows cũng tăng bộ đếm nên lần tải bắt đầu trước lúc lưu không ghi đè dòng vừa lưu.
  const movementsRequest = useRef(0);
  const fetchMovements = useCallback(async () => {
    const request = ++movementsRequest.current;
    try {
      const movs = await loadMovements(branchId);
      if (request === movementsRequest.current) setMovements(movs);
    } catch {
      // giữ dữ liệu đang có; lần sự kiện sau sẽ tải lại
    }
  }, [branchId]);

  // Dòng vừa lưu vào màn hình ngay (không chờ tải lại sổ); bỏ dòng đã có (trùng id) để không trừ đôi.
  const applyRows = (rows: Tables<"stock_movements">[]) => {
    if (rows.length === 0) return void fetchMovements(); // server không trả dòng: tải lại cho chắc
    movementsRequest.current++;
    const merge = (prev: Tables<"stock_movements">[]) => {
      const have = new Set(prev.map((m) => m.id));
      return [...prev, ...rows.filter((r) => !have.has(r.id))];
    };
    latestMovements.current = merge(latestMovements.current); // lệnh xếp hàng kế tiếp đọc ngay, không chờ vẽ lại
    setMovements(merge);
  };

  useEffect(() => {
    setLoading(true);
    setOrder(null); // đổi Chi nhánh/người dùng thì chốt lại thứ tự
    void fetchData();
    const reload = debounce(() => void fetchMovements());
    const unsub = subscribeMovements(branchId, reload);
    return () => {
      reload.cancel();
      unsub();
    };
  }, [branchId, fetchData, fetchMovements]);

  const lotsByItem = useMemo(() => stockByItem(movements), [movements]);
  const texts = useMemo(() => latestQtyText(movements), [movements]);
  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items]
  );

  // Lần trừ hôm nay mới nhất của mình theo món (nút + trả lại từ đây). Xem lại việc ghi dùng ở Bàn giao ca.
  const myLastUse = useMemo(
    () => myLastUses(movements, userId, new Date().toISOString()),
    [movements, userId]
  );

  // Món hay dùng của người dùng lên đầu; cùng số lần thì theo thứ tự tờ giấy (Nhóm rồi món).
  const list = useMemo(() => {
    const counts = order ?? new Map<string, number>();
    return items
      .filter((i) => !i.is_hidden && matchesQuery(i, query))
      .sort(
        (a, b) =>
          (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
          (groupOrder.get(a.group_id) ?? 0) -
            (groupOrder.get(b.group_id) ?? 0) ||
          compareItems(a, b)
      );
  }, [items, groupOrder, order, query]);

  const parsed = useMemo(() => {
    const errors: Record<string, string> = {};
    const rows: { item_id: string; qty: number }[] = [];
    for (const item of items) {
      const raw = inputs[item.id] ?? "";
      if (!raw.trim()) continue;
      const r = parseQty(raw, qtyOptsOf(item));
      if (!r.ok) errors[item.id] = r.error;
      else if (r.value > 0) rows.push({ item_id: item.id, qty: r.value });
    }
    return { errors, rows };
  }, [inputs, items]);

  // Nút −: trừ 1 và lưu ngay. Nút +: trả lại 1 từ lần trừ gần nhất của chính mình hôm nay
  // (qty > 1 thì sửa còn qty − 1, qty = 1 thì hủy). shortcut: bước cố định 1 đơn vị, số lớn gõ ở ô bên dưới.
  // Bấm khi lệnh trước chưa xong thì xếp hàng (bấm − rồi + ngay vẫn hoàn lại được), không bỏ lần bấm.
  async function runQuick(
    itemId: string,
    action: () => Promise<WriteResult | null>
  ) {
    if (!online) return;
    const bump = (d: number) =>
      setQuickPending((p) => ({ ...p, [itemId]: (p[itemId] ?? 0) + d }));
    bump(1);
    try {
      await enqueue(async () => {
        try {
          setSaveError(null); // trước lệnh: lỗi Đang dùng báo trong lệnh không bị xóa mất
          const result = await action();
          if (!result) return;
          if (result.error) setSaveError(result.error);
          else applyRows(result.rows);
        } catch {
          setSaveError("Không lưu được. Kiểm tra mạng.");
        }
      });
    } finally {
      bump(-1);
    }
  }

  // Món có hạn sau khui dài: sau khi lưu Ghi dùng, thêm Đang dùng rồi báo ngày khui → hạn.
  // Chạy trong hàng đợi: lệnh + kế tiếp hủy lần dùng thì DB gỡ đúng dòng Đang dùng vừa thêm.
  const openTracked = async (uses: { id: string; item_id: string }[]) => {
    const byItem = new Map(items.map((i) => [i.id, i]));
    const tracked = uses.filter((u) => {
      const item = byItem.get(u.item_id);
      return item !== undefined && tracksInUse(item);
    });
    const { error: err, rows } = await openInUse(
      branchId,
      tracked.map((u) => ({ item_id: u.item_id, use_id: u.id }))
    );
    // shortcut: Ghi dùng đã lưu mà Đang dùng lỗi thì chỉ báo, không hoàn tác Ghi dùng.
    if (err) {
      setSaveError(err);
      return;
    }
    const lines = rows.flatMap((r) => {
      const item = byItem.get(r.item_id);
      return (item && inUseNotice(item, r.opened_on)) || [];
    });
    if (lines.length > 0) setNotice(lines);
  };

  const quickUse = (item: Tables<"items">) =>
    runQuick(item.id, async () => {
      const result = await saveUses(branchId, [{ item_id: item.id, qty: 1 }]);
      if (!result.error) await openTracked(result.rows);
      return result;
    });

  // Tìm lần dùng lúc lệnh chạy (sau các lệnh − đang xếp hàng), không phải lúc bấm.
  const giveBack = (item: Tables<"items">) =>
    runQuick(item.id, async () => {
      const last = myLastUses(
        latestMovements.current,
        userId,
        new Date().toISOString()
      ).get(item.id);
      if (!last) return null;
      setNotice(null); // báo ngày khui của lần vừa trừ không còn đúng
      return changeUse(
        branchId,
        last,
        Math.max(0, round4(last.qty - 1)),
        latestMovements.current
      );
    });

  async function handleSave() {
    if (!online || busy.current || parsed.rows.length === 0) return;
    busy.current = true;
    setSaving(true);
    setSaveError(null);
    const uses = parsed.rows;
    // Chung hàng đợi với −/+ để nút + sau đó thấy đúng thứ tự các lần dùng.
    const { error: err } = await enqueue(async () => {
      const result = await saveUses(branchId, uses);
      if (result.error) return result;
      applyRows(result.rows); // trước khi lệnh xếp hàng kế tiếp chạy
      await openTracked(result.rows);
      return result;
    });
    if (err) setSaveError(err);
    else setInputs({});
    busy.current = false;
    setSaving(false);
  }

  if (loading)
    return (
      <View style={styles.center}>
        <Loading />
      </View>
    );
  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Không tải được dữ liệu. Kiểm tra mạng.</Text>
        <Pressable style={styles.primary} onPress={() => void fetchData()}>
          <Text style={styles.primaryText}>Thử lại</Text>
        </Pressable>
      </View>
    );

  const saveDisabled =
    !online ||
    saving ||
    parsed.rows.length === 0 ||
    Object.keys(parsed.errors).length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <View style={styles.searchRow}>
          <SearchInput
            containerStyle={styles.search}
            style={styles.input}
            placeholder="Tìm món"
            value={query}
            onChangeText={setQuery}
          />
          <ShiftButton
            branchId={branchId}
            userId={userId}
            isAdmin={isAdmin}
            online={online}
            items={itemsById}
          />
        </View>
        {!online && <Text style={styles.error}>Mất mạng — không lưu được</Text>}
        {saveError && <Text style={styles.error}>{saveError}</Text>}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {list.map((item) => {
          const stock = totalQty(lotsByItem.get(item.id) ?? []);
          const qty = parsed.rows.find((r) => r.item_id === item.id)?.qty ?? 0;
          // Đang có lệnh − chờ lưu thì cho bấm + trước (lệnh + xếp hàng sau lệnh −).
          const canGiveBack =
            myLastUse.has(item.id) || (quickPending[item.id] ?? 0) > 0;
          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.info}>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                    {item.name_zh ? ` · ${item.name_zh}` : ""}
                  </Text>
                  <Text style={styles.stockText}>
                    Tồn {formatStockQty(item, stock, texts.get(item.id))}
                  </Text>
                </View>
                <View style={styles.stepper}>
                  <Pressable
                    style={[styles.stepBtn, stock <= 0 && styles.disabled]}
                    disabled={stock <= 0 || saving || !online}
                    onPress={() => void quickUse(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Trừ 1 ${item.name}`}
                    hitSlop={4}
                  >
                    <Glyph name="minus" color={palette.accentDeep} size={22} />
                  </Pressable>
                  <View style={styles.stepDivider} />
                  <Pressable
                    style={[styles.stepBtn, !canGiveBack && styles.disabled]}
                    disabled={!canGiveBack || saving || !online}
                    onPress={() => void giveBack(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Trả lại 1 ${item.name}`}
                    hitSlop={4}
                  >
                    <Glyph name="plus" color={palette.accentDeep} size={22} />
                  </Pressable>
                </View>
              </View>
              <TextInput
                style={[styles.input, styles.qtyInput]}
                placeholder="Số lượng"
                value={inputs[item.id] ?? ""}
                onChangeText={(t) => setInputs((p) => ({ ...p, [item.id]: t }))}
              />
              {parsed.errors[item.id] && (
                <Text style={styles.error}>{parsed.errors[item.id]}</Text>
              )}
              {qty > stock && (
                <Text style={styles.warn}>
                  Vượt Tồn kho thực tế (
                  {formatStockQty(item, stock, texts.get(item.id))}) — vẫn lưu
                  được
                </Text>
              )}
            </View>
          );
        })}
      </ScrollView>

      {notice && <Toast lines={notice} onClose={closeNotice} />}
      <View style={styles.footer}>
        <Pressable
          style={[styles.primary, saveDisabled && styles.disabled]}
          disabled={saveDisabled}
          onPress={() => void handleSave()}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>{saving ? "Đang lưu…" : "Lưu"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, width: "100%" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  toolbar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  search: { flex: 1 },
  scrollContent: { padding: 16, paddingTop: 6, gap: 8, paddingBottom: 24 },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    padding: 12,
    fontSize: 16,
    backgroundColor: c.surface,
  },
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
    gap: 8,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "600", color: c.ink },
  stockText: { fontSize: 14, color: c.muted, fontVariant: ["tabular-nums"] },
  // Cụm −/+ dạng viên: hai nút 44 liền nhau, ngăn bằng vạch mảnh.
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    backgroundColor: c.accentSoft,
    overflow: "hidden",
  },
  stepBtn: {
    width: 48,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDivider: { width: 1, height: 22, backgroundColor: c.line },
  qtyInput: { paddingVertical: 9, fontSize: 15 },
  warn: { color: c.amber, fontSize: 14 },
  error: { color: c.red, fontSize: 14, textAlign: "center" },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  disabled: { opacity: 0.5 },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
}));
