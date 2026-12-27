import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, SectionList, StyleSheet, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { SearchInput } from "../ui/SearchInput";
import { TextInput } from "../ui/TextInput";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { Glyph } from "../ui/icons";
import { useTheme } from "../theme/ThemeContext";
import { Loading } from "../ui/Loading";
import { loadCatalog } from "../catalog/api";
import { buildSections } from "../catalog/sections";
import { ItemQtyModal } from "../components/ItemQtyModal";
import type { Tables } from "../lib/database.types";
import { confirmAction } from "../ui/confirm";
import { useNow } from "../lib/useNow";
import { useOnline } from "../lib/useOnline";
import { loadOrders } from "../orders/api";
import { incomingDaysOf, placedDayLabels } from "../orders/orders";
import { loadReceivingData } from "../orders/receivingApi";
import { assignMfg, loadMovements, saveCount } from "./api";
import { loadCountDraft, storeCountDraft } from "./countDraft";
import { parseShortDate } from "./date";
import { formatDayMonth, needsMfgDate, openedByCount } from "./expiry";
import { openInUse } from "./inUseApi";
import {
  checkedSince,
  countDiffs,
  countTimes,
  latestQtyText,
  localDate,
  stockByItem,
  totalQty,
  voidedIds,
  type CountDiff,
} from "./ledger";
import {
  formatQty,
  formatStockQty,
  OPEN_CASE_SIZE,
  parseQty,
  qtyOptsOf,
  readUnits,
  round4,
  unitHint,
} from "./qty";

type Props = {
  branchId: string;
  onOpenReceive: () => void;
};

type SectionData = {
  group: Tables<"item_groups">;
  data: Tables<"items">[];
};

export function CountScreen({ branchId, onOpenReceive }: Props) {
  const online = useOnline();
  const [groups, setGroups] = useState<Tables<"item_groups">[]>([]);
  const [items, setItems] = useState<Tables<"items">[]>([]);
  const [movements, setMovements] = useState<Tables<"stock_movements">[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [query, setQuery] = useState("");
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false); // chống bấm đôi trước khi state kịp cập nhật
  const [saveError, setSaveError] = useState<string | null>(null);
  const [diffs, setDiffs] = useState<CountDiff[] | null>(null);
  const [inUseNote, setInUseNote] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [askReceive, setAskReceive] = useState<string | null>(null);
  const [surplusDay, setSurplusDay] = useState<string | null>(null);
  const [mfgInputs, setMfgInputs] = useState<Record<string, string>>({});
  const [mfgErrors, setMfgErrors] = useState<Record<string, string>>({});
  const [mfgDone, setMfgDone] = useState<Set<string>>(() => new Set());
  useEffect(() => setAskReceive(null), [inputs]);

  // Nháp trên máy: số đang gõ sống sót khi app bị đứng/tắt. Chỉ ghi sau khi đã thử khôi phục.
  const draftReady = useRef(false);
  const [restored, setRestored] = useState(false);
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  useEffect(() => {
    let alive = true;
    void loadCountDraft(branchId).then((d) => {
      if (!alive) return;
      if (d) {
        setInputs((cur) => ({ ...d, ...cur })); // số vừa gõ thắng nháp cũ
        setRestored(true);
      }
      draftReady.current = true;
    });
    return () => {
      alive = false;
      if (draftReady.current) void storeCountDraft(branchId, inputsRef.current);
    };
  }, [branchId]);
  useEffect(() => {
    if (!draftReady.current) return;
    const t = setTimeout(() => {
      if (draftReady.current) void storeCountDraft(branchId, inputs); // đã lưu vào sổ thì không ghi lại
    }, 400);
    return () => clearTimeout(t);
  }, [inputs, branchId]);

  const fetchData = useCallback(async () => {
    setError(false);
    try {
      const [catalog, movs] = await Promise.all([
        loadCatalog(branchId),
        loadMovements(branchId),
      ]);
      setGroups(catalog.groups);
      setItems(catalog.items);
      setMovements(movs);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    setLoading(true);
    void fetchData();
  }, [fetchData]);

  const lotsByItem = useMemo(() => stockByItem(movements), [movements]);
  const texts = useMemo(() => latestQtyText(movements), [movements]);
  const { palette } = useTheme();
  const now = useNow();
  const checked = useMemo(() => checkedSince(movements, now), [movements, now]);

  const itemsById = useMemo(() => {
    const map = new Map<string, Tables<"items">>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const sections = useMemo<SectionData[]>(() => {
    return buildSections(groups, items, { query, showHidden: false }).map(
      (s) => ({
        group: s.group,
        data: s.items,
      })
    );
  }, [groups, items, query]);

  const validation = useMemo(() => {
    const errors: Record<string, string> = {};
    const parsedValues: Record<string, number> = {};
    const rows: {
      item_id: string;
      qty: number;
      expected_qty: number;
      qty_text: string | null;
    }[] = [];

    for (const item of items) {
      if (item.is_hidden) continue;
      const raw = inputs[item.id] ?? "";
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const parsed = parseQty(trimmed, qtyOptsOf(item));
      if (!parsed.ok) {
        errors[item.id] = parsed.error;
      } else {
        parsedValues[item.id] = parsed.value;
        const lots = lotsByItem.get(item.id);
        const expected = lots ? totalQty(lots) : 0;
        rows.push({
          item_id: item.id,
          qty: parsed.value,
          expected_qty: expected,
          qty_text: trimmed.length <= 40 ? trimmed : null,
        });
      }
    }

    return {
      errors,
      parsedValues,
      rows,
      hasError: Object.keys(errors).length > 0,
    };
  }, [inputs, items, lotsByItem]);

  async function handleSave(skipReceiveCheck: boolean) {
    if (
      !online ||
      savingRef.current ||
      validation.rows.length === 0 ||
      validation.hasError
    ) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    // expected_qty lấy từ sổ mới nhất (máy khác có thể vừa ghi), không từ bản tải lúc mở màn.
    let rows = validation.rows;
    try {
      const latestMovements = await loadMovements(branchId);
      const latest = stockByItem(latestMovements);
      rows = rows.map((r) => ({
        ...r,
        expected_qty: totalQty(latest.get(r.item_id) ?? []),
      }));
      const surplus = new Set(
        rows.filter((r) => r.qty > r.expected_qty).map((r) => r.item_id)
      );
      if (!skipReceiveCheck && surplus.size > 0) {
        const [{ orders, lines }, { receivedLineIds }] = await Promise.all([
          loadOrders(branchId),
          loadReceivingData(branchId),
        ]);
        const times = countTimes(latestMovements);
        const days = incomingDaysOf(
          surplus,
          orders,
          lines,
          receivedLineIds,
          times
        );
        if (days.length > 0) {
          const labels = placedDayLabels(orders, times);
          if (inputsRef.current === inputs)
            setAskReceive(
              days.map((d) => labels.get(d) ?? formatDayMonth(d)).join(", ")
            );
          savingRef.current = false;
          setSaving(false);
          return;
        }
      }
    } catch {
      setSaveError("Không lưu được. Kiểm tra mạng.");
      savingRef.current = false;
      setSaving(false);
      return;
    }

    const { batchId, error: err } = await saveCount(branchId, rows);
    if (err) {
      setSaveError(err);
      savingRef.current = false;
      setSaving(false);
      return;
    }

    void storeCountDraft(branchId, {});
    setAskReceive(null);
    setMfgInputs({});
    setMfgErrors({});
    setMfgDone(new Set());
    setSurplusDay(localDate(new Date().toISOString()));
    // shortcut: Kiểm kho đã lưu mà Đang dùng lỗi thì chỉ báo, không hoàn tác (giống Ghi dùng).
    const opened = openedByCount(rows, itemsById);
    if (opened.length)
      void openInUse(
        branchId,
        opened.map((item_id) => ({ item_id }))
      ).then(({ error: e }) =>
        setInUseNote(
          e ??
            `Đã thêm vào Đang dùng: ${opened
              .map((id) => itemsById.get(id)?.name ?? id)
              .join(", ")}`
        )
      );
    draftReady.current = false; // chặn cleanup/timer ghi lại nháp cũ
    // Ở lại Kiểm kho sau khi xem món lệch: xóa số đã lưu để không lưu trùng lần nữa.
    setInputs({});
    setRestored(false);
    try {
      const fresh = await loadMovements(branchId);
      setMovements(fresh);
      const saved = fresh.find((m) => m.batch_id === batchId);
      if (saved) setSurplusDay(localDate(saved.created_at));
      setDiffs(countDiffs(fresh, batchId));
    } catch {
      // Đã lưu nhưng tải lại lỗi: tính lệch từ chính các dòng vừa lưu, không báo "không lệch" sai.
      setDiffs(
        rows
          .filter((r) => r.qty !== r.expected_qty)
          .map((r) => ({
            item_id: r.item_id,
            expected: r.expected_qty,
            actual: r.qty,
            diff: round4(r.qty - r.expected_qty),
          }))
      );
    } finally {
      draftReady.current = true;
      savingRef.current = false;
      setSaving(false);
    }
  }

  const needingMfg = (diffs ?? []).filter((d) => {
    const item = itemsById.get(d.item_id);
    return (
      surplusDay !== null &&
      d.diff > 0 &&
      !mfgDone.has(d.item_id) &&
      item !== undefined &&
      needsMfgDate(item)
    );
  });
  const hasMfgInput = needingMfg.some((d) =>
    (mfgInputs[d.item_id] ?? "").trim()
  );

  async function handleSaveMfg() {
    if (!online || savingRef.current || surplusDay === null) return;
    savingRef.current = true;
    setSaving(true);
    const errors: Record<string, string> = {};
    const done = new Set(mfgDone);
    let latest: ReturnType<typeof stockByItem>;
    try {
      latest = stockByItem(await loadMovements(branchId));
    } catch {
      setMfgErrors(
        Object.fromEntries(
          needingMfg.map((d) => [d.item_id, "Không lưu được. Kiểm tra mạng."])
        )
      );
      savingRef.current = false;
      setSaving(false);
      return;
    }
    for (const d of needingMfg) {
      const raw = (mfgInputs[d.item_id] ?? "").trim();
      if (!raw) continue;
      const parsed = parseShortDate(raw, new Date());
      if (!parsed.ok) {
        errors[d.item_id] = parsed.error;
        continue;
      }
      const lot = latest
        .get(d.item_id)
        ?.find((l) => l.mfgDate === null && l.enteredOn === surplusDay);
      if (!lot) {
        errors[d.item_id] = "Phần dư này đã được dùng hoặc đã có Ngày sản xuất";
        continue;
      }
      const { error: err } = await assignMfg(
        branchId,
        d.item_id,
        Math.min(d.diff, lot.qty),
        parsed.value,
        lot
      );
      if (err) errors[d.item_id] = err;
      else done.add(d.item_id);
    }
    setMfgErrors(errors);
    setMfgDone(done);
    savingRef.current = false;
    setSaving(false);
    void fetchData();
  }

  function closeDiffs() {
    setDiffs(null);
    setInUseNote(null);
    setSurplusDay(null);
  }

  // Lần Kiểm kho gần nhất (dòng count chưa bị hủy có batch_id, seq lớn nhất) để xem lại món lệch.
  const latestBatchId = useMemo(() => {
    const voided = voidedIds(movements);
    let best: { seq: number; id: string } | null = null;
    for (const m of movements) {
      if (
        m.kind === "count" &&
        !voided.has(m.id) &&
        m.batch_id &&
        (!best || m.seq > best.seq)
      ) {
        best = { seq: m.seq, id: m.batch_id };
      }
    }
    return best?.id ?? null;
  }, [movements]);

  if (loading) {
    return (
      <View style={styles.center}>
        <Loading />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>
          Không tải được dữ liệu Kiểm kho. Kiểm tra mạng.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            setLoading(true);
            void fetchData();
          }}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>Thử lại</Text>
        </Pressable>
      </View>
    );
  }

  if (diffs !== null) {
    return (
      <View style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.diffContainer}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.diffTitle}>Món lệch sau Kiểm kho</Text>
          {diffs.length === 0 ? (
            <Text style={styles.emptyText}>Không có món nào lệch</Text>
          ) : (
            <Text style={styles.diffCount}>
              {diffs.length} món lệch so với sổ
            </Text>
          )}
          {diffs.map((d) => {
            const item = itemsById.get(d.item_id);
            const opts = {
              caseSize: item?.case_size ?? null,
              unit: item?.unit ?? "",
              byPercent: item?.record_by_percent ?? false,
              splitCases: false,
              units: readUnits(item?.units),
            };
            const name = item?.name ?? d.item_id;
            const expectedText = formatQty(d.expected, opts);
            const actualText = formatQty(d.actual, opts);
            const diffText = `${d.diff > 0 ? "+" : "−"}${formatQty(Math.abs(d.diff), opts)}`;
            return (
              <View key={d.item_id} style={styles.diffCard}>
                <View
                  style={styles.diffRow}
                  accessible
                  accessibilityLabel={`${name}: sổ ${expectedText}, đếm ${actualText}, lệch ${diffText}`}
                >
                  <View style={styles.diffBody}>
                    <Text style={styles.diffName}>{name}</Text>
                    <Text style={styles.diffMeta}>
                      Sổ {expectedText} → Đếm {actualText}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.diffBadge,
                      d.diff > 0 ? styles.diffUp : styles.diffDown,
                    ]}
                  >
                    {diffText}
                  </Text>
                </View>
                {needingMfg.includes(d) && (
                  <>
                    <Text style={styles.diffMeta}>
                      Ngày sản xuất của phần dư {diffText}
                    </Text>
                    <TextInput
                      style={styles.searchInput}
                      placeholder="dd/mm"
                      accessibilityLabel={`Ngày sản xuất của ${name}`}
                      value={mfgInputs[d.item_id] ?? ""}
                      onChangeText={(t) =>
                        setMfgInputs((p) => ({ ...p, [d.item_id]: t }))
                      }
                    />
                    {mfgErrors[d.item_id] && (
                      <Text style={styles.fieldError}>
                        {mfgErrors[d.item_id]}
                      </Text>
                    )}
                  </>
                )}
                {surplusDay !== null && mfgDone.has(d.item_id) && (
                  <Text style={styles.summaryText}>Đã lưu Ngày sản xuất</Text>
                )}
              </View>
            );
          })}
          {inUseNote && <Text style={styles.emptyText}>{inUseNote}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          {needingMfg.length > 0 && (
            <Pressable
              style={[
                styles.primaryButton,
                (!online || saving || !hasMfgInput) && styles.buttonDisabled,
              ]}
              disabled={!online || saving || !hasMfgInput}
              onPress={() => void handleSaveMfg()}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                {saving ? "Đang lưu…" : "Lưu Ngày sản xuất"}
              </Text>
            </Pressable>
          )}
          <Pressable
            style={
              needingMfg.length > 0 ? styles.linkButton : styles.primaryButton
            }
            onPress={closeDiffs}
            accessibilityRole="button"
          >
            <Text
              style={
                needingMfg.length > 0
                  ? styles.centerLink
                  : styles.primaryButtonText
              }
            >
              {needingMfg.length > 0 ? "Để sau" : "Xong"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const saveDisabled =
    !online || saving || validation.rows.length === 0 || validation.hasError;
  const errorIds = Object.keys(validation.errors);
  const firstErrorItem = errorIds.length
    ? (itemsById.get(errorIds[0]) ?? null)
    : null;

  const editingItem = editingItemId
    ? (itemsById.get(editingItemId) ?? null)
    : null;
  const editingHint = unitHint(editingItem ?? undefined);
  const editingQty = editingItem
    ? validation.parsedValues[editingItem.id]
    : undefined;
  const editingError = editingItem
    ? (validation.errors[editingItem.id] ?? null)
    : null;
  const editingPreview =
    editingItem && editingQty !== undefined && !editingError
      ? `= ${formatStockQty(editingItem, editingQty, inputs[editingItem.id])}`
      : null;

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <View style={styles.searchRow}>
          <SearchInput
            containerStyle={styles.search}
            style={styles.searchInput}
            placeholder="Tìm món"
            value={query}
            onChangeText={setQuery}
          />
          {latestBatchId && (
            <Pressable
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.iconButtonPressed,
              ]}
              onPress={() => setDiffs(countDiffs(movements, latestBatchId))}
              accessibilityRole="button"
              accessibilityLabel="Xem món lệch lần trước"
            >
              <Glyph name="history" color={palette.accentDeep} size={22} />
            </Pressable>
          )}
        </View>
        {restored && (
          <Pressable
            style={styles.linkButton}
            onPress={() =>
              confirmAction({
                title: "Xóa số đang gõ dở?",
                message: "Các số chưa lưu trên màn này sẽ mất.",
                confirmText: "Xóa",
                destructive: true,
                onConfirm: () => {
                  setInputs({});
                  setRestored(false);
                  void storeCountDraft(branchId, {});
                },
              })
            }
            accessibilityRole="button"
          >
            <Text style={styles.link}>Có số gõ dở chưa lưu · Xóa hết</Text>
          </Pressable>
        )}
        {!online && <Text style={styles.error}>Mất mạng — không lưu được</Text>}
        {saveError && <Text style={styles.error}>{saveError}</Text>}
      </View>

      <SectionList<Tables<"items">, SectionData>
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {section.group.name}
              {section.group.name_zh ? ` (${section.group.name_zh})` : ""}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const parsedQty = validation.parsedValues[item.id];
          const fieldError = validation.errors[item.id];
          const lots = lotsByItem.get(item.id);
          const stockText = formatStockQty(
            item,
            lots ? totalQty(lots) : 0,
            texts.get(item.id)
          );
          return (
            <Pressable
              style={styles.itemRow}
              onPress={() => setEditingItemId(item.id)}
              accessibilityRole="button"
            >
              <View style={styles.itemTop}>
                <Text style={styles.itemName}>
                  {item.name}
                  {item.name_zh ? ` · ${item.name_zh}` : ""}
                </Text>
                <Text style={styles.stockQty}>Tồn {stockText}</Text>
              </View>
              {!item.skip_count && !checked.has(item.id) && (
                <Text style={styles.uncheckedTag}>Chưa kiểm</Text>
              )}
              <Text style={styles.itemMeta}>
                Đơn vị tính: {item.unit}
                {item.case_size !== null
                  ? item.case_size === OPEN_CASE_SIZE
                    ? ` · Thùng và ${item.unit.toLowerCase()} đếm riêng`
                    : ` · Quy cách thùng: ${item.case_size}`
                  : ""}
                {item.record_by_percent ? " · Ghi theo %" : ""}
              </Text>
              {parsedQty !== undefined && (
                <Text style={styles.summaryText}>
                  Đã đếm: {formatStockQty(item, parsedQty, inputs[item.id])}
                </Text>
              )}
              {fieldError && (
                <Text style={styles.fieldError}>{fieldError}</Text>
              )}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.emptyText}>Không có món phù hợp.</Text>
          </View>
        }
      />

      <View style={styles.footer}>
        {firstErrorItem && (
          // Lỗi chỉ hiện dưới từng món, món ở xa thì không thấy: báo ngay trên nút Lưu, bấm để mở món đó.
          <Pressable
            style={styles.linkButton}
            onPress={() => setEditingItemId(firstErrorItem.id)}
            accessibilityRole="button"
          >
            <Text style={styles.fieldError}>
              Chưa lưu được: {errorIds.length} món nhập chưa đúng (
              {errorIds.map((id) => itemsById.get(id)?.name ?? id).join(", ")}
              ). Bấm để sửa {firstErrorItem.name}:{" "}
              {validation.errors[firstErrorItem.id]}
            </Text>
          </Pressable>
        )}
        {askReceive !== null && (
          <Text style={styles.askText}>
            Hàng đơn ngày {askReceive} đã về chưa? Nhận hàng trước rồi kiểm lại.
          </Text>
        )}
        <Pressable
          style={[
            askReceive === null ? styles.primaryButton : styles.linkButton,
            saveDisabled && styles.buttonDisabled,
          ]}
          disabled={saveDisabled}
          onPress={() => void handleSave(askReceive !== null)}
          accessibilityRole="button"
        >
          <Text
            style={
              askReceive === null ? styles.primaryButtonText : styles.centerLink
            }
          >
            {saving
              ? "Đang lưu…"
              : askReceive === null
                ? "Lưu"
                : "Hàng chưa về, vẫn lưu"}
          </Text>
        </Pressable>
        {askReceive !== null && (
          <Pressable
            style={styles.primaryButton}
            onPress={onOpenReceive}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Sang Nhận hàng</Text>
          </Pressable>
        )}
      </View>

      <ItemQtyModal
        visible={editingItem !== null}
        title={
          editingItem
            ? `${editingItem.name}${editingItem.name_zh ? ` · ${editingItem.name_zh}` : ""}`
            : ""
        }
        info={
          editingItem
            ? [
                `Đơn vị tính: ${editingItem.unit}`,
                ...(editingHint ? [editingHint] : []),
              ]
            : []
        }
        label="Số đếm được"
        value={editingItem ? (inputs[editingItem.id] ?? "") : ""}
        error={editingError}
        preview={editingPreview}
        onChangeText={(text) => {
          if (!editingItem) return;
          setInputs((prev) => ({ ...prev, [editingItem.id]: text }));
        }}
        onDone={() => setEditingItemId(null)}
        onReset={() => {
          if (editingItem) {
            const id = editingItem.id;
            setInputs((prev) => {
              const next = { ...prev };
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
  linkButton: { minHeight: 44, justifyContent: "center" },
  link: { color: c.accentDeep, fontSize: 15, fontWeight: "600" },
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
    paddingBottom: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  search: { flex: 1 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonPressed: { backgroundColor: c.accentSoft },
  searchInput: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: c.surface,
  },
  listContent: { paddingBottom: 24 },
  sectionHeader: {
    backgroundColor: c.accentSoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: c.accentDeep },
  itemRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.accentSoft,
    backgroundColor: c.surface,
    gap: 6,
  },
  uncheckedTag: { fontSize: 12, fontWeight: "700", color: c.amber },
  itemTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  itemName: { flex: 1, fontSize: 16, fontWeight: "600", color: c.ink },
  stockQty: { fontSize: 14, fontWeight: "600", color: c.muted },
  itemMeta: { fontSize: 13, color: c.muted },
  summaryText: { fontSize: 13, color: c.accentDeep, fontWeight: "600" },
  fieldError: { color: c.red, fontSize: 14 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  primaryButton: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  buttonDisabled: { opacity: 0.5 },
  primaryButtonText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  error: { color: c.red, textAlign: "center", fontSize: 15 },
  emptyText: { color: c.muted, textAlign: "center", fontSize: 15 },
  diffContainer: { padding: 16, gap: 10 },
  diffTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  diffCount: { fontSize: 14, color: c.muted, marginBottom: 4 },
  centerLink: {
    color: c.accentDeep,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  askText: { color: c.ink, fontSize: 15, marginBottom: 12 },
  diffRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  diffCard: {
    gap: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  diffBody: { flex: 1, gap: 4 },
  diffName: { fontSize: 16, fontWeight: "600", color: c.ink },
  diffMeta: { fontSize: 14, color: c.muted },
  diffBadge: {
    fontSize: 15,
    fontWeight: "700",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  diffUp: { backgroundColor: c.greenSoft, color: c.green },
  diffDown: { backgroundColor: c.redSoft, color: c.red },
}));
