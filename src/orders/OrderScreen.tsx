import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { debounce } from "../lib/debounce";
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Pressable } from "../ui/Pressable";
import { confirmAction } from "../ui/confirm";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { Loading } from "../ui/Loading";
import { loadCatalog } from "../catalog/api";
import { compareGroups, compareItems } from "../catalog/sections";
import { ItemQtyModal } from "../components/ItemQtyModal";
import type { Tables } from "../lib/database.types";
import { NET_ERROR } from "../lib/saveError";
import { useOnline } from "../lib/useOnline";
import { loadMovements, subscribeMovements } from "../stock/api";
import { localDate, stockByItem, totalQty } from "../stock/ledger";
import { formatItemQty, parseQty, qtyOptsOf, unitHint } from "../stock/qty";
import {
  deleteDraft,
  loadBranchSheet,
  loadOrderHistory,
  loadRecentOrders,
  placeOrder,
  saveDraft,
  subscribeOrders,
  type OrderHistory,
  type OrderLineRow,
  type OrderRow,
} from "./api";
import {
  draftGoneElsewhere,
  incomingByItem,
  projectedQty,
  suggestedDrafts,
} from "./orders";
import { DraftSheet } from "./DraftSheet";
import { orderSheetRows, sheetModelFor } from "./exportSheet";
import { formatDate } from "../stock/date";
import { subscribeReceiving } from "./receivingApi";
import type { ForecastRow } from "./suggest";
import { SuggestSheet } from "./SuggestSheet";

type Props = { branchId: string; branchName: string };

export function OrderScreen({ branchId, branchName }: Props) {
  const online = useOnline();
  const [groups, setGroups] = useState<Tables<"item_groups">[]>([]);
  const [items, setItems] = useState<Tables<"items">[]>([]);
  const [movements, setMovements] = useState<Tables<"stock_movements">[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [lines, setLines] = useState<OrderLineRow[]>([]);
  const [receivedLineIds, setReceivedLineIds] = useState<Set<string>>(
    () => new Set()
  );
  const [history, setHistory] = useState<OrderHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [initFor, setInitFor] = useState<string | null>(null); // Nhóm đã nạp số từ đơn nháp
  const [saving, setSaving] = useState(false);
  const busy = useRef(false); // chống bấm đôi trước khi state kịp cập nhật
  const [message, setMessage] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const failedInputs = useRef<Record<string, string> | null>(null); // số đã lưu lỗi: không tự thử lại cho tới khi người dùng gõ thêm
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  const dirty = useRef(false); // có số chưa lưu (chỉ đặt khi người dùng gõ)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [branchSheet, setBranchSheet] = useState<unknown>(null);
  // Mỗi Nhóm nhớ chỗ cuộn riêng (mất khi tắt app hoặc app tự nạp lại); Nhóm chưa mở thì từ đầu.
  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollByGroup = useRef(new Map<string, number>());
  const restoring = useRef(false); // vừa đổi Nhóm: bỏ sự kiện cuộn do nội dung đổi, chưa phải người dùng cuộn
  const restoreScroll = () =>
    listRef.current?.scrollTo({
      y: (groupId && scrollByGroup.current.get(groupId)) || 0,
      animated: false,
    });
  // Nội dung Nhóm mới có thể đổi chiều cao vài lần (nạp số nháp): cuộn lại mỗi lần trong lúc chờ,
  // hết thời gian chờ hoặc người dùng tự cuộn thì bắt đầu ghi lại vị trí.
  useEffect(() => {
    if (!restoring.current) return;
    restoreScroll(); // Nhóm mới cao bằng Nhóm cũ thì không có onContentSizeChange
    const done = setTimeout(() => (restoring.current = false), 800);
    return () => clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);
  const userScrolled = () => (restoring.current = false);
  const rememberScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (groupId && !restoring.current)
      scrollByGroup.current.set(groupId, e.nativeEvent.contentOffset.y);
  };

  // Chỉ nhận kết quả của lần tải mới nhất; lần tải cũ về sau bị bỏ.
  const latestRequest = useRef(0);
  const fetchData = useCallback(async () => {
    const request = ++latestRequest.current;
    setError(false);
    try {
      const [catalog, movs, ord, bs] = await Promise.all([
        loadCatalog(branchId),
        loadMovements(branchId),
        loadRecentOrders(branchId),
        loadBranchSheet(branchId),
      ]);
      if (request !== latestRequest.current) return;
      setGroups([...catalog.groups].sort(compareGroups));
      setItems(catalog.items);
      setMovements(movs);
      setOrders(ord.orders);
      setLines(ord.lines);
      setReceivedLineIds(ord.receivedLineIds);
      setBranchSheet(bs);
      setGroupId((g) => g ?? catalog.groups[0]?.id ?? null);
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
    const unsubOrders = subscribeOrders(branchId, reload);
    const unsubMovements = subscribeMovements(branchId, reload);
    const unsubReceiving = subscribeReceiving(branchId, reload);
    return () => {
      reload.cancel();
      unsubOrders();
      unsubMovements();
      unsubReceiving();
    };
  }, [branchId, fetchData]);

  const lotsByItem = useMemo(() => stockByItem(movements), [movements]);
  const incoming = useMemo(
    () => incomingByItem(orders, lines, receivedLineIds),
    [orders, lines, receivedLineIds]
  );
  useEffect(() => {
    if (!suggestOpen) return;
    let stale = false;
    loadOrderHistory(branchId).then(
      (loaded) => {
        if (!stale) setHistory(loaded);
      },
      () => {
        if (stale) return;
        setSuggestOpen(false);
        setMessage(NET_ERROR);
      }
    );
    return () => {
      stale = true;
    };
  }, [suggestOpen, branchId, orders]);
  const suggestData = useMemo(
    () => history && { groups, items, movements, ...history },
    [groups, items, movements, history]
  );
  const draft = useMemo(
    () =>
      orders.find((o) => o.group_id === groupId && o.placed_at === null) ??
      null,
    [orders, groupId]
  );
  const draftLines = useMemo(
    () => (draft ? lines.filter((l) => l.order_id === draft.id) : []),
    [lines, draft]
  );
  const groupItems = useMemo(
    () =>
      items
        .filter((i) => i.group_id === groupId && !i.is_hidden)
        .sort(compareItems),
    [items, groupId]
  );
  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items]
  );

  // Nạp số từ đơn nháp một lần mỗi khi đổi Nhóm (realtime không ghi đè chữ đang gõ).
  useEffect(() => {
    if (loading || !groupId || initFor === groupId) return;
    setInputs(
      Object.fromEntries(draftLines.map((l) => [l.item_id, String(l.qty)]))
    );
    setInitFor(groupId);
  }, [loading, groupId, initFor, draftLines]);

  // Máy khác vừa đặt/xóa đơn nháp đang mở: bỏ số cũ trên màn để không đặt lại thành đơn trùng.
  const shownDraft = useRef<string | null>(null);
  const changedHere = useRef(false); // máy này vừa đặt/xóa: vẫn dọn số nhưng không báo "máy khác"
  useEffect(() => {
    const prev = shownDraft.current;
    shownDraft.current = draft?.id ?? null;
    if (!draftGoneElsewhere(prev, draft, orders, groupId)) return;
    dirty.current = false;
    setInputs({});
    if (!changedHere.current)
      setMessage("Đơn nháp này vừa được đặt hoặc xóa trên máy khác.");
    changedHere.current = false;
  }, [draft, orders, groupId]);

  const parsed = useMemo(() => {
    const errors: Record<string, string> = {};
    const values: Record<string, number> = {};
    const wanted = new Map<string, number>();
    for (const item of groupItems) {
      const raw = inputs[item.id] ?? "";
      if (!raw.trim()) continue;
      const r = parseQty(raw, qtyOptsOf(item));
      if (!r.ok) errors[item.id] = r.error;
      else {
        values[item.id] = r.value;
        if (r.value > 0) wanted.set(item.id, r.value);
      }
    }
    return { errors, values, wanted };
  }, [inputs, groupItems]);

  // Đơn đang đặt (số đang nhập trong nháp) vẽ theo mẫu tờ của Xuất ảnh; ngày = Ngày của đơn nếu đặt lúc này.
  const draftModel = useMemo(() => {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return null;
    const rows = orderSheetRows(
      groupItems,
      new Map(Object.entries(parsed.values))
    );
    return sheetModelFor({
      kind: "order",
      branchName,
      branchSheet,
      group,
      items: groupItems,
      catalog: items,
      qtyByItem: new Map(groupItems.map((i, idx) => [i.id, rows[idx].qty])),
    });
  }, [
    groups,
    groupId,
    groupItems,
    items,
    parsed.values,
    branchName,
    branchSheet,
  ]);
  // Như ảnh Xuất: ngày in trên ảnh là hôm nay, không phải Ngày của đơn.
  const draftDate = formatDate(localDate(new Date().toISOString()));

  // Alert xác nhận giữ closure cũ; đọc dữ liệu mới nhất từ ref khi thực sự lưu/đặt.
  const latest = useRef({
    orders,
    lines,
    draft,
    draftLines,
    wanted: parsed.wanted,
    scope: new Set<string>(),
  });
  latest.current = {
    orders,
    lines,
    draft,
    draftLines,
    wanted: parsed.wanted,
    scope: new Set(groupItems.map((i) => i.id)),
  };

  const hasErrors = Object.keys(parsed.errors).length > 0;

  async function run(action: () => Promise<string | null>) {
    if (!online || busy.current) return;
    busy.current = true;
    changedHere.current = false;
    setSaving(true);
    setMessage(null);
    try {
      const err = await action();
      setMessage(err);
      await fetchData();
    } catch {
      setMessage(NET_ERROR);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  // Tự lưu nháp: không nút, không thông báo khi thành công; lỗi thì dừng, chờ người dùng gõ tiếp.
  async function autosave() {
    if (!groupId || !online || busy.current) return;
    const cur = latest.current;
    if (!cur.draft && cur.wanted.size === 0) {
      dirty.current = false; // chưa có nháp mà cũng chẳng có số nào: không tạo nháp rỗng
      return;
    }
    busy.current = true;
    dirty.current = false;
    setSaveState("saving");
    let reason = NET_ERROR;
    try {
      const { error: err } = await saveDraft(
        branchId,
        groupId,
        { order: cur.draft, lines: cur.draftLines },
        cur.wanted,
        cur.scope
      );
      if (err) {
        reason = err;
        throw new Error(err);
      }
      await fetchData();
      setMessage(null);
      setSaveState("saved");
    } catch {
      dirty.current = true;
      failedInputs.current = inputsRef.current;
      setSaveState("error");
      setMessage(`${reason} Gõ lại để lưu nháp.`);
      await fetchData(); // có thể máy khác đã tạo nháp Nhóm này: nạp lại để lần sau ghi đúng
    } finally {
      busy.current = false;
    }
  }

  // Gõ xong khoảng 0,8 giây thì lưu; đang lưu dở thì lưu tiếp phần mới ngay khi xong.
  useEffect(() => {
    if (!dirty.current || hasErrors || !online || saveState === "saving")
      return;
    if (saveState === "error" && failedInputs.current === inputs) return;
    const timer = setTimeout(() => void autosave(), 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs, hasErrors, online, saveState]);

  // Đổi Nhóm hay rời màn: lưu ngay phần chưa lưu, không mất số vừa gõ.
  const flush = () => {
    if (dirty.current && !hasErrors) void autosave();
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => flushRef.current(), []);

  const handlePlace = () => {
    if (!groupId || parsed.wanted.size === 0) {
      setMessage("Đơn chưa có món nào");
      return;
    }
    const openedFor = draft?.id ?? null;
    confirmAction({
      title: "Đặt hàng?",
      message: "Đơn sẽ khóa, không sửa được nữa và các món thành Hàng đang về.",
      confirmText: "Đặt hàng",
      onConfirm: () =>
        void run(async () => {
          const cur = latest.current;
          // Hộp xác nhận mở lâu/chồng nhau: đơn đã đặt hoặc đổi trong lúc đó thì không đặt nữa.
          if (
            (openedFor && cur.draft?.id !== openedFor) ||
            cur.wanted.size === 0
          )
            return "Đơn đã thay đổi. Xem lại rồi bấm đặt lại.";
          dirty.current = false;
          const saved = await saveDraft(
            branchId,
            groupId,
            { order: cur.draft, lines: cur.draftLines },
            cur.wanted,
            cur.scope
          );
          if (saved.error || !saved.orderId) return saved.error;
          const placed = await placeOrder(saved.orderId);
          if (!placed.error) {
            changedHere.current = true;
            setInitFor(null); // nạp lại cho đơn nháp mới (rỗng)
          }
          return placed.error ?? "Đã đặt: các món thành Hàng đang về";
        }),
    });
  };

  const handleApply = (rows: ForecastRow[]) => {
    const reject = (reason: string) => {
      setSuggestOpen(false);
      setMessage(reason);
    };
    if (hasErrors) return reject("Sửa ô nhập sai trước khi áp dụng đề xuất");
    if (busy.current) return reject("Đang lưu dở. Chờ lưu xong rồi áp dụng.");
    const drafts = () =>
      suggestedDrafts(rows, latest.current.orders, latest.current.lines, {
        groupId,
        wanted: latest.current.wanted,
      });
    const ordersNow = () =>
      latest.current.orders.map((o) => `${o.id} ${o.placed_at}`).join();
    const seen = ordersNow();
    const apply = () => {
      setSuggestOpen(false);
      void run(async () => {
        if (ordersNow() !== seen)
          return "Đơn vừa thay đổi trên máy khác. Bấm AI để xem lại đề xuất.";
        for (const { groupId: id, existing, wanted } of drafts()) {
          const { error: err } = await saveDraft(
            branchId,
            id,
            existing,
            wanted,
            new Set(
              items
                .filter((i) => i.group_id === id && !i.is_hidden)
                .map((i) => i.id)
            )
          );
          if (err) return `Chưa điền hết đề xuất. ${err}`;
          if (id === groupId) {
            dirty.current = false;
            setInputs(
              Object.fromEntries(
                [...wanted].map(([itemId, qty]) => [itemId, String(qty)])
              )
            );
          }
        }
        setSaveState("saved");
        return `Đã điền ${rows.length} món vào đơn nháp. Xem lại từng Nhóm rồi bấm Đặt hàng.`;
      });
    };
    const replaced = drafts().reduce((sum, d) => sum + d.replaced, 0);
    if (replaced === 0) return apply();
    confirmAction({
      title: "Thay số đã gõ?",
      message: `${replaced} món trong đơn nháp đang có số khác, sẽ đổi theo đề xuất.`,
      confirmText: "Áp dụng",
      onConfirm: apply,
    });
  };

  const handleDelete = () => {
    if (!draft) return;
    confirmAction({
      title: "Xóa đơn nháp?",
      message: "Các số đã lưu trong nháp sẽ mất.",
      confirmText: "Xóa",
      destructive: true,
      onConfirm: () =>
        void run(async () => {
          const { error: err } = await deleteDraft(draft.id);
          if (!err) {
            changedHere.current = true;
            dirty.current = false;
            setInputs({});
            setInitFor(groupId);
          }
          return err;
        }),
    });
  };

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

  const placeDisabled =
    !online || saving || saveState === "saving" || hasErrors;

  const editingItem = editingItemId
    ? (itemsById.get(editingItemId) ?? null)
    : null;
  const editingInfo = editingItem
    ? (() => {
        const stock = totalQty(lotsByItem.get(editingItem.id) ?? []);
        const coming = incoming.get(editingItem.id) ?? 0;
        const hint = unitHint(editingItem);
        return [
          `Tồn kho thực tế: ${formatItemQty(editingItem, stock)}`,
          `Hàng đang về: ${formatItemQty(editingItem, coming)}`,
          `Tồn kho dự tính: ${formatItemQty(editingItem, projectedQty(stock, coming))}`,
          ...(hint ? [hint] : []),
        ];
      })()
    : [];
  const editingQty = editingItem ? parsed.values[editingItem.id] : undefined;
  const editingError = editingItem
    ? (parsed.errors[editingItem.id] ?? null)
    : null;
  const editingPreview =
    editingItem && editingQty !== undefined && !editingError
      ? `= ${formatItemQty(editingItem, editingQty)}`
      : null;

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabs}
        contentContainerStyle={styles.tabsContent}
        accessibilityRole="tablist"
      >
        {groups.map((g) => (
          <Pressable
            key={g.id}
            style={[styles.chip, g.id === groupId && styles.chipSelected]}
            onPress={() => {
              if (g.id !== groupId) {
                if (busy.current || saveState === "saving") return; // đang lưu: đợi xong rồi đổi
                if (hasErrors) {
                  setMessage("Sửa ô nhập sai trước khi đổi Nhóm");
                  return;
                }
                flush();
              }
              if (g.id !== groupId) restoring.current = true;
              setGroupId(g.id);
              setEditingItemId(null);
              setMessage(null);
            }}
            accessibilityRole="tab"
            aria-selected={g.id === groupId}
          >
            <Text
              style={[
                styles.chipText,
                g.id === groupId && styles.chipTextSelected,
              ]}
            >
              {g.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.statusRow}>
        <Text style={styles.saveStatus}>
          {saveState === "saving"
            ? "Đang lưu…"
            : saveState === "saved"
              ? "Đã tự lưu"
              : saveState === "error"
                ? "Chưa lưu được"
                : ""}
        </Text>
        <Pressable
          style={styles.viewBtn}
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
        >
          <Text style={styles.viewBtnText}>Đơn đang đặt</Text>
        </Pressable>
      </View>
      {!online && <Text style={styles.error}>Mất mạng — không lưu được</Text>}
      {message && <Text style={styles.message}>{message}</Text>}

      <View style={styles.listArea}>
        <ScrollView
          ref={listRef}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={50}
          onScroll={rememberScroll}
          onScrollEndDrag={rememberScroll}
          onMomentumScrollEnd={rememberScroll}
          onScrollBeginDrag={userScrolled}
          onContentSizeChange={() => {
            if (restoring.current) restoreScroll();
          }}
        >
          <Text style={styles.section}>{draft ? "Đơn nháp" : "Đơn mới"}</Text>
          {groupItems.map((item) => {
            const stock = totalQty(lotsByItem.get(item.id) ?? []);
            const coming = incoming.get(item.id) ?? 0;
            const validQty = parsed.values[item.id];
            const fieldError = parsed.errors[item.id];
            return (
              <Pressable
                key={item.id}
                style={styles.row}
                disabled={saving}
                onPress={() => setEditingItemId(item.id)}
                accessibilityRole="button"
              >
                <Text style={styles.name}>
                  {item.name}
                  {item.name_zh ? ` · ${item.name_zh}` : ""}
                </Text>
                <View style={styles.rowBody}>
                  <View style={styles.stats}>
                    {[
                      ["Tồn kho", formatItemQty(item, stock)],
                      ["Đang về", formatItemQty(item, coming)],
                      [
                        "Dự tính",
                        formatItemQty(item, projectedQty(stock, coming)),
                      ],
                    ].map(([label, value]) => (
                      <View key={label} style={styles.stat}>
                        <Text style={styles.statLabel}>{label}</Text>
                        <Text style={styles.statValue}>{value}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.orderCol}>
                    <Text style={styles.statLabel}>Đặt</Text>
                    <Text
                      style={[
                        styles.orderQty,
                        validQty === undefined && styles.orderEmpty,
                      ]}
                    >
                      {validQty === undefined
                        ? "—"
                        : formatItemQty(item, validQty)}
                    </Text>
                  </View>
                </View>
                {fieldError && (
                  <Text style={styles.fieldError}>{fieldError}</Text>
                )}
              </Pressable>
            );
          })}
          {groupItems.length === 0 && (
            <Text style={styles.meta}>Nhóm này chưa có món.</Text>
          )}
        </ScrollView>
        <Pressable
          style={({ pressed }) => [styles.bubble, pressed && styles.pressed]}
          onPress={() => {
            flush();
            setHistory(null);
            setSuggestOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="AI đề xuất đặt hàng"
        >
          <Text style={styles.bubbleText}>AI</Text>
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Pressable
          style={[styles.primary, placeDisabled && styles.disabled]}
          disabled={placeDisabled}
          onPress={handlePlace}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>Đặt hàng</Text>
        </Pressable>
        {draft && (
          <Pressable
            style={styles.linkBtn}
            disabled={!online || saving}
            onPress={handleDelete}
            accessibilityRole="button"
          >
            <Text style={styles.danger}>Xóa đơn nháp</Text>
          </Pressable>
        )}
      </View>

      <SuggestSheet
        visible={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        data={suggestData}
        disabled={!online || saving || saveState === "saving"}
        onApply={handleApply}
      />
      <DraftSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        model={draftModel}
        date={draftDate}
      />
      <ItemQtyModal
        visible={editingItem !== null}
        title={
          editingItem
            ? `${editingItem.name}${editingItem.name_zh ? ` · ${editingItem.name_zh}` : ""}`
            : ""
        }
        info={editingInfo}
        label="Số lượng đặt"
        placeholder="0"
        value={editingItem ? (inputs[editingItem.id] ?? "") : ""}
        error={editingError}
        preview={editingPreview}
        onChangeText={(t) => {
          if (!editingItem) return;
          dirty.current = true;
          setInputs((p) => ({ ...p, [editingItem.id]: t }));
        }}
        onDone={() => setEditingItemId(null)}
        onReset={() => {
          if (editingItem) {
            const id = editingItem.id;
            dirty.current = true;
            setInputs((p) => {
              const next = { ...p };
              delete next[id];
              return next;
            });
          }
          setEditingItemId(null);
        }}
      />
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, width: "100%" },
  listArea: { flex: 1 },
  listContent: { paddingBottom: 80 },
  bubble: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.accentDeep,
  },
  pressed: { opacity: 0.8 },
  bubbleText: { fontSize: 18, fontWeight: "700", color: c.onAccent },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  tabs: {
    flexGrow: 0,
    flexShrink: 0,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  tabsContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  chip: {
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: c.accentSoft,
  },
  chipSelected: { backgroundColor: c.accentDeep },
  chipText: { fontSize: 15, color: c.ink },
  chipTextSelected: { color: c.onAccent, fontWeight: "600" },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  saveStatus: { flex: 1, fontSize: 13, color: c.muted },
  viewBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.accentDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  viewBtnText: { color: c.accentDeep, fontSize: 14, fontWeight: "600" },
  section: {
    fontSize: 14,
    fontWeight: "600",
    color: c.accentDeep,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: c.accentSoft,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.accentSoft,
    backgroundColor: c.surface,
    gap: 8,
  },
  name: { fontSize: 16, fontWeight: "600", color: c.ink },
  rowBody: { flexDirection: "row", alignItems: "center", gap: 12 },
  stats: {
    flex: 1,
    maxWidth: 280, // web rộng: nhãn không cách xa số
    backgroundColor: c.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
  },
  stat: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  statLabel: { fontSize: 13, color: c.muted },
  statValue: {
    fontSize: 14,
    fontWeight: "600",
    color: c.ink,
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
    textAlign: "right",
  },
  orderCol: { flex: 1, alignItems: "center", justifyContent: "center" },
  orderQty: {
    fontSize: 22,
    fontWeight: "700",
    color: c.accentDeep,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  orderEmpty: { color: c.muted, fontWeight: "400" },
  meta: { fontSize: 13, color: c.muted, paddingHorizontal: 16 },
  fieldError: { color: c.red, fontSize: 14 },
  error: { color: c.red, fontSize: 14, textAlign: "center" },
  message: {
    color: c.accentDeep,
    fontSize: 14,
    textAlign: "center",
    padding: 8,
  },
  footer: {
    padding: 16,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  disabled: { opacity: 0.5 },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  linkBtn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  danger: { color: c.red, fontSize: 15, fontWeight: "600" },
}));
