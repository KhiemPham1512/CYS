import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import * as ImagePicker from "expo-image-picker";
import { SCRIM } from "../ui/overlay";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { SheetRise } from "../ui/SheetRise";
import { Loading } from "../ui/Loading";
import { loadCatalog, loadCatalogReadOnly } from "../catalog/api";
import { compareGroups, compareItems } from "../catalog/sections";
import type { Tables } from "../lib/database.types";
import { useOnline } from "../lib/useOnline";
import { formatItemQty } from "../stock/qty";
import { loadOrders, type OrderLineRow, type OrderRow } from "../orders/api";
import {
  incomingByDay,
  pendingBlocks,
  placedDayLabels,
} from "../orders/orders";
import { loadMovements } from "../stock/api";
import { countTimes as getCountTimes } from "../stock/ledger";
import { DayTabs, activeDayOf } from "../ui/DayTabs";
import { loadReceivingData } from "../orders/receivingApi";
import { sheetStrings } from "../orders/exportSheet";
import {
  lineAliasKey,
  suggestItems,
  type CompareStatus,
  type RawLine,
} from "./orderReconcile";
import { reviewSupplierOrder } from "./orderReview";
import {
  packReadResults,
  readCacheKey,
  unpackReadResults,
} from "./readOrderCache";
import {
  loadAliases,
  readOrderImages,
  saveAlias,
  type ImageInput,
} from "./readOrderApi";

const MAX_IMAGES = 6;
const STATUS_TEXT: Record<CompareStatus, string> = {
  ok: "Đúng",
  less: "Ảnh ít hơn đã đặt",
  more: "Ảnh nhiều hơn đã đặt",
  missing: "Ảnh không có món này",
  extra: "Ngoài đơn đã đặt",
};

type Props = { userId: string; branchId: string };

export function ReadOrderScreen({ userId, branchId }: Props) {
  const online = useOnline();
  const [groups, setGroups] = useState<Tables<"item_groups">[]>([]);
  const [items, setItems] = useState<Tables<"items">[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [lines, setLines] = useState<OrderLineRow[]>([]);
  const [receivedLineIds, setReceivedLineIds] = useState<Set<string>>(
    () => new Set()
  );
  const [countTimes, setCountTimes] = useState<string[]>([]);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [aliases, setAliases] = useState<Record<string, string>>({});
  const [readOnly, setReadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [picked, setPicked] = useState<ImageInput[]>([]);
  const [read, setRead] = useState<RawLine[][] | null>(null);
  const [parts, setParts] = useState<(RawLine[] | null)[]>([]); // kết quả từng ảnh đã chọn
  const [savedAt, setSavedAt] = useState<number | null>(null); // giờ lưu kết quả đang hiện (null: vừa đọc xong ở phiên này)
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);

  const touched = useRef(false); // người dùng đã chọn/đọc ảnh: không áp kết quả cũ đè lên

  // Kết quả đọc nhớ trên máy (theo người dùng và Chi nhánh): rời tab hay thoát app vào lại vẫn còn, không phải đọc lại (tốn lượt, chờ lâu).
  useEffect(() => {
    let cancelled = false;
    touched.current = false;
    setRead(null);
    setParts([]);
    setPicked([]);
    setSavedAt(null);
    AsyncStorage.getItem(readCacheKey(userId, branchId))
      .then((raw) => {
        const saved = unpackReadResults(raw, Date.now());
        if (!saved || cancelled || touched.current) return;
        setParts(saved.parts);
        setRead(saved.parts);
        setSavedAt(saved.savedAt);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId, branchId]);
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState<RawLine | null>(null); // tên lạ đang chọn món

  const latestRequest = useRef(0);
  const fetchData = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoadError(false);
    try {
      const [catalog, ord, rec, movs, al, ro] = await Promise.all([
        loadCatalog(branchId),
        loadOrders(branchId),
        loadReceivingData(branchId),
        loadMovements(branchId),
        loadAliases(branchId),
        loadCatalogReadOnly(branchId),
      ]);
      if (request !== latestRequest.current) return;
      setGroups([...catalog.groups].sort(compareGroups));
      setItems(catalog.items);
      setOrders(ord.orders);
      setLines(ord.lines);
      setReceivedLineIds(rec.receivedLineIds);
      setCountTimes(getCountTimes(movs));
      setAliases(al);
      setReadOnly(ro);
    } catch {
      if (request === latestRequest.current) setLoadError(true);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    setLoading(true);
    void fetchData();
  }, [fetchData]);

  // Ảnh đơn đã đặt là đơn của một ngày: chỉ so với hàng chưa nhận của MỘT Ngày của đơn (mặc định mới nhất), không cộng đơn ngày khác.
  // Một đơn đặt gồm nhiều Nhóm: trong ngày đó so với mọi Nhóm, khớp tên trong toàn bộ món.
  const blocks = useMemo(
    () => pendingBlocks(orders, lines, receivedLineIds, countTimes),
    [orders, lines, receivedLineIds, countTimes]
  );
  const days = useMemo(() => [...new Set(blocks.map((b) => b.day))], [blocks]);
  const dayLabels = useMemo(
    () => placedDayLabels(orders, countTimes),
    [orders, countTimes]
  );
  const activeDay = activeDayOf(days, pickedDay, true);
  const placedGroupNames = useMemo(() => {
    const ids = new Set(
      blocks.filter((b) => b.day === activeDay).map((b) => b.groupId)
    );
    return groups.filter((g) => ids.has(g.id)).map((g) => g.name);
  }, [groups, blocks, activeDay]);

  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items]
  );

  // Danh sách chọn món cho tên lạ: theo Nhóm, mỗi Nhóm một tiêu đề.
  const itemsByGroup = useMemo(
    () =>
      groups.map((g) => ({
        group: g,
        items: items.filter((i) => i.group_id === g.id).sort(compareItems),
      })),
    [groups, items]
  );

  // Món để khớp: thêm tên in và chữ Trung trên tờ đặt hàng (cột items.sheet), gần tên nhà cung cấp hơn tên trong app.
  const matchItems = useMemo(
    () =>
      items.map((i) => {
        const printed = sheetStrings(i.sheet, ["name", "zh"] as const);
        return {
          id: i.id,
          name: i.name,
          unit: i.unit,
          case_size: i.case_size,
          alt_name: printed.name ?? null,
          name_zh: printed.zh ?? i.name_zh,
        };
      }),
    [items]
  );

  const review = useMemo(() => {
    if (!read) return null;
    return reviewSupplierOrder({
      images: read,
      items: matchItems,
      aliases,
      // chỉ phần chưa nhận hàng của ngày đang chọn
      ordered:
        (activeDay &&
          incomingByDay(orders, lines, receivedLineIds, countTimes).get(
            activeDay
          )) ||
        new Map(),
    });
  }, [
    read,
    orders,
    lines,
    receivedLineIds,
    countTimes,
    activeDay,
    matchItems,
    aliases,
  ]);

  async function pickImages() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES,
      base64: true,
      quality: 0.8,
    });
    if (res.canceled) return;
    const chosen = res.assets
      .filter((a) => a.base64)
      .map((a) => ({ mime: a.mimeType ?? "image/jpeg", data: a.base64 ?? "" }));
    touched.current = true;
    setPicked(chosen.slice(0, MAX_IMAGES));
    setParts([]);
    setRead(null);
    setSavedAt(null);
    AsyncStorage.removeItem(readCacheKey(userId, branchId)).catch(
      () => undefined
    );
    setMessage(
      chosen.length > MAX_IMAGES ? `Chỉ lấy ${MAX_IMAGES} ảnh đầu tiên` : null
    );
  }

  // Mỗi ảnh một lượt gọi để gộp ảnh chồng nhau ở máy (mergeRawLines); một ảnh lỗi thì báo, không so một nửa.
  async function readAll() {
    if (!online || readingRef.current || picked.length === 0) return;
    touched.current = true;
    readingRef.current = true; // chống bấm đôi trước khi state kịp cập nhật
    setReading(true);
    setMessage(null);
    // Ảnh đã đọc xong giữ lại; bấm lại chỉ đọc các ảnh còn lỗi (không tốn thêm lượt).
    const todo = picked.map((_, i) => i).filter((i) => !parts[i]);
    const results = await Promise.all(
      todo.map((i) => readOrderImages(branchId, [picked[i]]))
    );
    readingRef.current = false;
    setReading(false);
    const next = [...parts];
    todo.forEach((i, k) => {
      next[i] = results[k].lines ?? null;
    });
    setParts(next);
    const failed = results.find((r) => r.error);
    if (failed) {
      const done = next.filter((x) => x).length;
      setMessage(
        `${failed.error} Đã đọc ${done}/${picked.length} ảnh, bấm đọc lại để đọc tiếp ảnh còn lại. Hoặc tự so ảnh với đơn đã đặt.`
      );
      return;
    }
    const all = next.map((x) => x ?? []);
    setRead(all);
    setSavedAt(null);
    if (all.some((p) => p.length > 0))
      AsyncStorage.setItem(
        readCacheKey(userId, branchId),
        packReadResults(all, Date.now())
      ).catch(() => undefined);
  }

  async function remember(line: RawLine, itemId: string) {
    setAsking(null);
    // Cập nhật màn hình ngay (mạng chậm thì bảng so sánh không đứng yên làm người dùng bấm lại), lỗi thì trả về như cũ.
    const key = lineAliasKey(line.name);
    const before = aliases[key];
    setAliases((a) => ({ ...a, [key]: itemId }));
    if (readOnly) return; // quán theo: chỉ áp cho lần đọc này, không lưu (chỉ quán gốc dạy tên mới)
    const { error } = await saveAlias(branchId, line.name, itemId);
    if (!error) {
      setMessage(null);
      return;
    }
    // Chỉ hoàn lại nếu chưa có lần chọn khác đè lên trong lúc chờ.
    setAliases((a) => {
      if (a[key] !== itemId) return a;
      const next = { ...a };
      if (before) next[key] = before;
      else delete next[key];
      return next;
    });
    setMessage(error);
  }

  if (loading)
    return (
      <View style={styles.center}>
        <Loading />
      </View>
    );
  if (loadError)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Không tải được dữ liệu. Kiểm tra mạng.</Text>
        <Pressable
          style={styles.primary}
          onPress={() => {
            setLoading(true);
            void fetchData();
          }}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>Thử lại</Text>
        </Pressable>
      </View>
    );

  const nameOf = (id: string) => itemsById.get(id)?.name ?? "(món đã xóa)";
  const noLines = review && read && read.every((r) => r.length === 0);

  return (
    <View style={styles.container}>
      {!online && (
        <Text style={styles.error}>Mất mạng — không đọc được ảnh</Text>
      )}
      {message && <Text style={styles.error}>{message}</Text>}
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>
          1. Chọn ảnh chụp đơn (tối đa {MAX_IMAGES})
        </Text>
        {placedGroupNames.length === 0 ? (
          <Text style={styles.note}>
            Không còn hàng chờ nhận để đối chiếu. Đặt hàng trước ở mục Đặt hàng.
          </Text>
        ) : (
          <>
            {days.length > 1 && (
              <DayTabs
                days={days}
                labels={dayLabels}
                active={activeDay}
                onPick={setPickedDay}
              />
            )}
            <View style={styles.pad}>
              <Text style={styles.meta}>
                Đối chiếu với đơn đã đặt của: {placedGroupNames.join(", ")}.
              </Text>
              <Text style={styles.meta}>
                Ảnh được gửi đi để đọc: nên cắt bớt số điện thoại, địa chỉ, giá.
              </Text>
              <Pressable
                style={[styles.secondary, reading && styles.disabled]}
                disabled={reading}
                onPress={() => void pickImages()}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryText}>
                  {picked.length > 0
                    ? `Đã chọn ${picked.length} ảnh · chọn lại`
                    : "Chọn ảnh"}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primary,
                  (!online || reading || picked.length === 0) &&
                    styles.disabled,
                ]}
                disabled={!online || reading || picked.length === 0}
                onPress={() => void readAll()}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>
                  {reading ? "Đang đọc ảnh..." : "Đọc ảnh và đối chiếu"}
                </Text>
              </Pressable>
            </View>
          </>
        )}

        {review && (
          <>
            <Text style={styles.section}>2. Kết quả đối chiếu</Text>
            {savedAt !== null && (
              <Text style={styles.note}>
                Đã đọc lúc{" "}
                {new Date(savedAt).toLocaleString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                })}
              </Text>
            )}
            {noLines ? (
              <Text style={styles.error}>
                Không đọc được dòng nào. Thử ảnh rõ hơn, hoặc tự so ảnh với đơn
                đã đặt.
              </Text>
            ) : (
              <Text style={review.allOk ? styles.okBanner : styles.warnBanner}>
                {review.allOk
                  ? "Đã ổn: ảnh khớp đơn đã đặt."
                  : "Có chỗ chưa khớp, xem bên dưới. Đơn đã đặt không bị sửa."}
              </Text>
            )}

            {review.unknown.map((line, i) => (
              <View key={`u${i}`} style={styles.row}>
                <Text style={styles.name}>{line.name}</Text>
                <Text style={styles.meta}>
                  {line.qty} {line.unit} · tên này chưa biết là món nào
                </Text>
                {suggestItems(line.name, matchItems).map((it) => (
                  <Pressable
                    key={it.id}
                    style={[styles.suggest, !online && styles.disabled]}
                    disabled={!online}
                    onPress={() => void remember(line, it.id)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.suggestText}>→ {it.name}</Text>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.secondary, !online && styles.disabled]}
                  disabled={!online}
                  onPress={() => setAsking(line)}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryText}>Món khác…</Text>
                </Pressable>
              </View>
            ))}

            {review.matched.length > 0 && (
              <>
                <Text style={styles.note}>Đã khớp</Text>
                {review.matched.map(({ line, itemId, via }, i) => (
                  <View key={`m${i}`} style={styles.row}>
                    <Text style={styles.name}>{line.name}</Text>
                    <Text style={styles.meta}>
                      → {nameOf(itemId)} · {via === "alias" ? "đã nhớ" : "đoán"}
                    </Text>
                    <Pressable
                      style={[styles.secondary, !online && styles.disabled]}
                      disabled={!online}
                      onPress={() => setAsking(line)}
                      accessibilityRole="button"
                      accessibilityLabel={`Sửa món khớp cho ${line.name}`}
                    >
                      <Text style={styles.secondaryText}>Sửa</Text>
                    </Pressable>
                  </View>
                ))}
              </>
            )}

            {review.unconvertible.map(({ line, itemId }, i) => (
              <View key={`c${i}`} style={styles.row}>
                <Text style={styles.name}>{nameOf(itemId)}</Text>
                <Text style={styles.warnText}>
                  Không quy đổi được “{line.qty} {line.unit}”: kiểm tra đơn vị
                  hoặc quy cách của món rồi so tay.
                </Text>
              </View>
            ))}

            {review.rows.map((r) => {
              const item = itemsById.get(r.itemId);
              const bad = r.status !== "ok";
              return (
                <View key={r.itemId} style={[styles.row, bad && styles.rowBad]}>
                  <Text style={styles.name}>{nameOf(r.itemId)}</Text>
                  <Text style={styles.meta}>
                    Đã đặt {formatItemQty(item, r.ordered)} · Trên ảnh{" "}
                    {formatItemQty(item, r.supplied)}
                  </Text>
                  <Text style={bad ? styles.warnText : styles.okText}>
                    {STATUS_TEXT[r.status]}
                  </Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <Modal
        visible={asking !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setAsking(null)}
      >
        <View style={styles.modalBackdrop}>
          <SheetRise style={styles.modalCard}>
            <Text style={styles.modalTitle}>{asking?.name} là món nào?</Text>
            <ScrollView>
              {itemsByGroup.map(({ group, items: groupList }) => (
                <View key={group.id}>
                  <Text style={styles.pickGroup}>{group.name}</Text>
                  {groupList.map((it) => (
                    <Pressable
                      key={it.id}
                      style={styles.pickRow}
                      onPress={() => asking && void remember(asking, it.id)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.name}>{it.name}</Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </ScrollView>
            <Pressable
              style={styles.secondary}
              onPress={() => setAsking(null)}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>Để sau</Text>
            </Pressable>
          </SheetRise>
        </View>
      </Modal>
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
  section: {
    fontSize: 16,
    fontWeight: "700",
    color: c.accentDeep,
    padding: 16,
    backgroundColor: c.accentSoft,
  },
  pad: { padding: 16, gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 16 },
  chip: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: c.surface,
  },
  chipOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  chipText: { fontSize: 15, color: c.ink, fontWeight: "600" },
  chipTextOn: { color: c.onAccent },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.accentSoft,
    backgroundColor: c.surface,
    gap: 4,
  },
  rowBad: { backgroundColor: c.amberSoft },
  name: { fontSize: 16, fontWeight: "600", color: c.ink },
  meta: { fontSize: 13, color: c.muted },
  note: { fontSize: 14, color: c.muted, padding: 16 },
  okText: { fontSize: 14, fontWeight: "600", color: c.green },
  warnText: { fontSize: 14, fontWeight: "600", color: c.amber },
  okBanner: {
    fontSize: 15,
    fontWeight: "700",
    color: c.green,
    backgroundColor: c.greenSoft,
    padding: 14,
  },
  warnBanner: {
    fontSize: 15,
    fontWeight: "700",
    color: c.amber,
    backgroundColor: c.amberSoft,
    padding: 14,
  },
  error: { color: c.red, fontSize: 14, textAlign: "center", padding: 8 },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  secondary: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    backgroundColor: c.surface,
  },
  disabled: { opacity: 0.5 },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  secondaryText: { color: c.ink, fontSize: 16, fontWeight: "600" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: SCRIM,
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    backgroundColor: c.surface,
    borderRadius: 12,
    maxHeight: "85%",
    padding: 16,
    gap: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  suggest: {
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: c.accentSoft,
  },
  suggestText: { fontSize: 15, fontWeight: "600", color: c.accentDeep },
  pickGroup: {
    fontSize: 13,
    fontWeight: "700",
    color: c.accentDeep,
    paddingTop: 12,
  },
  pickRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.accentSoft,
    minHeight: 44,
    justifyContent: "center",
  },
}));
