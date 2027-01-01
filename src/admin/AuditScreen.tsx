import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { useOnline } from "../lib/useOnline";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { changeUse, loadMemberNames } from "../stock/api";
import { parseShortDate } from "../stock/date";
import { localDate, localTime } from "../stock/ledger";
import { round4 } from "../stock/qty";
import { useTheme } from "../theme/ThemeContext";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { confirmAction } from "../ui/confirm";
import { Glyph } from "../ui/icons";
import { Loading } from "../ui/Loading";
import { Menu, type MenuItem } from "../ui/Menu";
import { SCRIM } from "../ui/overlay";
import { PageHeader } from "../ui/PageHeader";
import { Pressable } from "../ui/Pressable";
import { SearchInput } from "../ui/SearchInput";
import { SheetRise } from "../ui/SheetRise";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";
import { listUsers, type ManagedUser } from "../users/api";
import { loadAuditFeed, type AuditRow } from "./api";
import { describeChange, type AuditEntry } from "./auditLog";
import {
  AUDIT_CATEGORIES,
  asRecord,
  fixableUse,
  groupByDay,
  presetRange,
  type AuditCategory,
  type DatePreset,
  type FixableUse,
} from "./auditView";

type Props = { branchId: string };

type EditingUse = {
  fix: FixableUse;
  itemName: string;
  who: string;
  time: string;
};

const TABLE_LABEL: Record<string, string> = {
  items: "Món",
  item_groups: "Nhóm",
  branch_settings: "Cài đặt",
  members: "Tài khoản",
  stock_movements: "Kho",
  stock_rollback: "Kho",
  branch_reset: "Chi nhánh",
  branches: "Chi nhánh",
  password_reset: "Tài khoản",
  owners: "Tài khoản",
  purchase_order_lines: "Đơn đặt hàng",
  purchase_receipts: "Nhận hàng",
};

const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "today", label: "Hôm nay" },
  { key: "7d", label: "7 ngày" },
  { key: "custom", label: "Chọn ngày" },
];

const dateOrNull = (raw: string) => {
  if (!raw.trim()) return { ok: true as const, value: null };
  const r = parseShortDate(raw, new Date());
  return r.ok ? { ok: true as const, value: r.value } : { ok: false as const };
};

function formatDayHeading(day: string, label: string): string {
  if (label !== "Hôm nay" && label !== "Hôm qua") return label;
  const [, mm, dd] = day.split("-");
  return `${label} · ${dd}/${mm}`;
}

// Nhật ký thay đổi: ai, lúc nào, thay đổi gì (cũ → mới). Chỉ Quản trị (máy chủ kiểm lại).
export function AuditScreen({ branchId }: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_LAYOUT;
  const online = useOnline();
  const { palette } = useTheme();
  const today = localDate(new Date().toISOString());

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [actor, setActor] = useState<string | null>(null);
  const [category, setCategory] = useState<AuditCategory | null>(null);
  const [preset, setPreset] = useState<DatePreset>("all");
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [itemText, setItemText] = useState("");
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [editing, setEditing] = useState<EditingUse | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const customFrom = dateOrNull(fromText);
  const customTo = dateOrNull(toText);
  const presetDates = preset === "custom" ? null : presetRange(preset, today);
  const datesOk = preset === "custom" ? customFrom.ok && customTo.ok : true;
  const fromValue =
    preset === "custom"
      ? customFrom.ok
        ? customFrom.value
        : null
      : (presetDates?.from ?? null);
  const toValue =
    preset === "custom"
      ? customTo.ok
        ? customTo.value
        : null
      : (presetDates?.to ?? null);

  // Chỉ nhận kết quả của lần tải mới nhất (đổi bộ lọc nhanh không bị kết quả cũ ghi đè).
  const latest = useRef(0);
  const fetchData = useCallback(async () => {
    if (!datesOk) return;
    const request = ++latest.current;
    setLoading(true);
    setActionError(null);
    const res = await loadAuditFeed(branchId, {
      actor,
      from: fromValue,
      to: toValue,
      itemId: null,
      category,
    });
    if (request !== latest.current) return;
    setRows(res.rows);
    setError(res.error);
    setLoading(false);
  }, [branchId, actor, datesOk, fromValue, toValue, category]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    listUsers(branchId).then(
      (r) => setUsers(r.data ?? []),
      () => {}
    );
    loadMemberNames(branchId).then(setNames, () => {});
  }, [branchId]);

  // shortcut: lọc tên món ở máy trên tối đa 200 dòng mới nhất đã tải (Loại lọc ở máy chủ).
  const shown = useMemo(() => {
    const q = itemText.trim().toLowerCase();
    return q
      ? rows.filter((r) => (r.item_name ?? "").toLowerCase().includes(q))
      : rows;
  }, [rows, itemText]);

  const groups = useMemo(() => groupByDay(shown, today), [shown, today]);

  const hasFilter =
    actor !== null || category !== null || preset !== "all" || itemText !== "";

  const clear = () => {
    setActor(null);
    setCategory(null);
    setPreset("all");
    setFromText("");
    setToText("");
    setItemText("");
  };

  const actorLabel = useMemo(() => {
    if (actor === null) return "Tất cả";
    const found = users.find((u) => u.user_id === actor);
    return names.get(actor) ?? found?.email ?? "Tất cả";
  }, [actor, users, names]);

  const categoryLabel =
    AUDIT_CATEGORIES.find((c) => c.key === category)?.label ?? "Tất cả";

  const actorItems: MenuItem[] = useMemo(
    () => [
      {
        key: "all",
        label: "Tất cả",
        selected: actor === null,
        onPress: () => setActor(null),
      },
      ...users.map((u) => ({
        key: u.user_id,
        label: names.get(u.user_id) ?? u.email,
        selected: actor === u.user_id,
        onPress: () => setActor(u.user_id),
      })),
    ],
    [actor, users, names]
  );

  const categoryItems: MenuItem[] = useMemo(
    () => [
      {
        key: "all",
        label: "Tất cả",
        selected: category === null,
        onPress: () => setCategory(null),
      },
      ...AUDIT_CATEGORIES.map((c) => ({
        key: c.key,
        label: c.label,
        selected: category === c.key,
        onPress: () => setCategory(c.key),
      })),
    ],
    [category]
  );

  const openEdit = (
    fix: FixableUse,
    itemName: string,
    who: string,
    time: string
  ) => {
    setEditing({ fix, itemName, who, time });
    setEditValue(String(fix.qty));
    setEditError(null);
    setSavingEdit(false);
  };

  const closeEdit = () => {
    if (savingEdit) return;
    setEditing(null);
  };

  const submitEdit = async () => {
    if (!editing || savingEdit) return;
    const normalized = editValue.trim().replace(",", ".");
    const parsed = normalized ? Number(normalized) : Number.NaN;
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) {
      setEditError("Số lượng phải lớn hơn 0");
      return;
    }
    const nextQty = round4(parsed);
    if (nextQty === editing.fix.qty) {
      setEditing(null);
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    const res = await changeUse(
      branchId,
      { id: editing.fix.id, item_id: editing.fix.itemId },
      nextQty
    );
    setSavingEdit(false);
    if (res.error) {
      setEditError(res.error);
      return;
    }
    setEditing(null);
    void fetchData();
  };

  const askVoid = (
    fix: FixableUse,
    itemName: string,
    who: string,
    time: string
  ) => {
    confirmAction({
      title: `Hủy Ghi dùng ${fix.qty} ${itemName}?`,
      message: `Của ${who} lúc ${time}. Số này được trả lại vào tồn kho.`,
      confirmText: "Hủy lần ghi",
      destructive: true,
      onConfirm: () => {
        void (async () => {
          setActionError(null);
          const res = await changeUse(
            branchId,
            { id: fix.id, item_id: fix.itemId },
            0
          );
          if (res.error) {
            setActionError(res.error);
            return;
          }
          void fetchData();
        })();
      },
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.inner}>
        <PageHeader title="Nhật ký thay đổi" />

        <View style={styles.filters}>
          <SearchInput
            containerStyle={styles.searchWrap}
            style={styles.searchInput}
            value={itemText}
            onChangeText={setItemText}
            placeholder="Tìm món"
            accessibilityLabel="Tìm món"
          />

          <Menu
            items={actorItems}
            label="Lọc theo người"
            width={240}
            triggerStyle={styles.selectTrigger}
            trigger={
              <>
                <Text style={styles.selectText} numberOfLines={1}>
                  Người: {actorLabel}
                </Text>
                <Glyph name="chevDown" color={palette.muted} size={16} />
              </>
            }
          />

          <Menu
            items={categoryItems}
            label="Lọc theo loại"
            width={220}
            triggerStyle={styles.selectTrigger}
            trigger={
              <>
                <Text style={styles.selectText} numberOfLines={1}>
                  Loại: {categoryLabel}
                </Text>
                <Glyph name="chevDown" color={palette.muted} size={16} />
              </>
            }
          />

          <View style={styles.presetGroup} accessibilityRole="radiogroup">
            {DATE_PRESETS.map((p, idx) => {
              const selected = preset === p.key;
              return (
                <Pressable
                  key={p.key}
                  style={[
                    styles.presetBtn,
                    idx > 0 && styles.presetBtnBorder,
                    selected && styles.presetBtnSelected,
                  ]}
                  onPress={() => setPreset(p.key)}
                  accessibilityRole="radio"
                  aria-checked={selected}
                >
                  <Text
                    style={[
                      styles.presetText,
                      selected && styles.presetTextSelected,
                    ]}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {preset === "custom" ? (
            <>
              <View style={styles.dateField}>
                <TextInput
                  style={[
                    styles.dateInput,
                    !customFrom.ok && styles.inputError,
                  ]}
                  value={fromText}
                  onChangeText={setFromText}
                  placeholder="Từ dd/mm"
                  accessibilityLabel="Từ ngày"
                />
                {!customFrom.ok ? (
                  <Text style={styles.fieldError}>Ngày không hợp lệ</Text>
                ) : null}
              </View>
              <View style={styles.dateField}>
                <TextInput
                  style={[styles.dateInput, !customTo.ok && styles.inputError]}
                  value={toText}
                  onChangeText={setToText}
                  placeholder="Đến dd/mm"
                  accessibilityLabel="Đến ngày"
                />
                {!customTo.ok ? (
                  <Text style={styles.fieldError}>Ngày không hợp lệ</Text>
                ) : null}
              </View>
            </>
          ) : null}

          {hasFilter ? (
            <Pressable
              style={styles.clearBtn}
              onPress={clear}
              accessibilityRole="button"
            >
              <Text style={styles.clearText}>Xóa lọc</Text>
            </Pressable>
          ) : null}
        </View>

        {actionError ? (
          <Text style={styles.actionError} accessibilityRole="alert">
            {actionError}
          </Text>
        ) : null}

        {loading ? (
          <Loading />
        ) : error ? (
          <View style={styles.state}>
            <Text style={styles.error}>{error}</Text>
            <Pressable
              style={styles.retry}
              onPress={() => void fetchData()}
              accessibilityRole="button"
            >
              <Text style={styles.retryText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : shown.length === 0 ? (
          <View style={styles.state}>
            <Text style={styles.meta}>
              {hasFilter
                ? "Không có thay đổi khớp bộ lọc."
                : "Chưa có thay đổi nào."}
            </Text>
            {hasFilter ? (
              <Pressable
                style={styles.clearBtn}
                onPress={clear}
                accessibilityRole="button"
              >
                <Text style={styles.clearText}>Xóa lọc</Text>
              </Pressable>
            ) : null}
          </View>
        ) : wide ? (
          <>
            <View style={styles.tableCard}>
              <View style={[styles.row, styles.head]}>
                <Text style={[styles.cell, styles.colTime, styles.headText]}>
                  GIỜ
                </Text>
                <Text style={[styles.cell, styles.colWho, styles.headText]}>
                  AI
                </Text>
                <Text style={[styles.cell, styles.colWhat, styles.headText]}>
                  MÓN / ĐỐI TƯỢNG
                </Text>
                <Text style={[styles.cell, styles.colChange, styles.headText]}>
                  THAY ĐỔI
                </Text>
                <View style={styles.colAction} />
              </View>

              {groups.map((group) => (
                <View key={group.day}>
                  <View style={styles.dayRow}>
                    <Text style={styles.dayRowText}>
                      {formatDayHeading(group.day, group.label)}
                    </Text>
                  </View>
                  {group.rows.map((r, idx) => {
                    const time = localTime(r.logged_at);
                    const who =
                      (r.actor && names.get(r.actor)) ||
                      r.actor_email ||
                      "Hệ thống";
                    const what =
                      r.item_name ||
                      (TABLE_LABEL[r.table_name] ?? r.table_name);
                    const fix = online ? fixableUse(r, today) : null;
                    return (
                      <LogRow
                        key={`${r.logged_at}-${idx}`}
                        row={r}
                        time={time}
                        who={who}
                        what={what}
                        wide
                        menu={
                          fix ? (
                            <RowMenu
                              itemName={what}
                              onEdit={() => openEdit(fix, what, who, time)}
                              onVoid={() => askVoid(fix, what, who, time)}
                            />
                          ) : null
                        }
                      />
                    );
                  })}
                </View>
              ))}
            </View>
            {rows.length >= 200 ? (
              <Text style={styles.meta}>
                Chỉ hiện 200 dòng mới nhất. Chọn ngày để xem cũ hơn.
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.narrowList}>
              {groups.map((group) => (
                <View key={group.day} style={styles.narrowGroup}>
                  <Text style={styles.dayHeadingNarrow}>
                    {formatDayHeading(group.day, group.label)}
                  </Text>
                  {group.rows.map((r, idx) => {
                    const time = localTime(r.logged_at);
                    const who =
                      (r.actor && names.get(r.actor)) ||
                      r.actor_email ||
                      "Hệ thống";
                    const what =
                      r.item_name ||
                      (TABLE_LABEL[r.table_name] ?? r.table_name);
                    const fix = online ? fixableUse(r, today) : null;
                    return (
                      <LogRow
                        key={`${r.logged_at}-${idx}`}
                        row={r}
                        time={time}
                        who={who}
                        what={what}
                        wide={false}
                        menu={
                          fix ? (
                            <RowMenu
                              itemName={what}
                              onEdit={() => openEdit(fix, what, who, time)}
                              onVoid={() => askVoid(fix, what, who, time)}
                            />
                          ) : null
                        }
                      />
                    );
                  })}
                </View>
              ))}
            </View>
            {rows.length >= 200 ? (
              <Text style={styles.meta}>
                Chỉ hiện 200 dòng mới nhất. Chọn ngày để xem cũ hơn.
              </Text>
            ) : null}
          </>
        )}
      </View>

      <Modal
        visible={editing !== null}
        animationType="fade"
        transparent
        onRequestClose={closeEdit}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <SheetRise style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sửa Ghi dùng</Text>
              <CloseButton onPress={closeEdit} />
            </View>
            {editing ? (
              <Text style={styles.modalSub}>
                {editing.itemName} · {editing.who} · {editing.time}
              </Text>
            ) : null}
            <TextInput
              style={[styles.modalInput, editError && styles.inputError]}
              autoFocus
              keyboardType="decimal-pad"
              value={editValue}
              onChangeText={(text) => {
                setEditValue(text);
                if (editError) setEditError(null);
              }}
              editable={!savingEdit}
              onSubmitEditing={() => void submitEdit()}
              accessibilityLabel="Số lượng mới"
            />
            {editError ? (
              <Text style={styles.fieldError} accessibilityRole="alert">
                {editError}
              </Text>
            ) : null}
            <Pressable
              style={[styles.primary, savingEdit && styles.disabled]}
              disabled={savingEdit}
              onPress={() => void submitEdit()}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>Lưu</Text>
            </Pressable>
          </SheetRise>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

function RowMenu({
  itemName,
  onEdit,
  onVoid,
}: {
  itemName: string;
  onEdit: () => void;
  onVoid: () => void;
}) {
  const items: MenuItem[] = [
    { key: "edit", label: "Sửa số lượng", onPress: onEdit },
    {
      key: "void",
      label: "Hủy lần ghi này",
      danger: true,
      divider: true,
      onPress: onVoid,
    },
  ];
  return <Menu items={items} label={`Sửa Ghi dùng ${itemName}`} />;
}

function LogRow({
  row,
  time,
  who,
  what,
  wide,
  menu,
}: {
  row: AuditRow;
  time: string;
  who: string;
  what: string;
  wide: boolean;
  menu: React.ReactNode;
}) {
  const newData = asRecord(row.new_data);
  const entry: AuditEntry = {
    table_name: row.table_name,
    action: row.action,
    old_data: asRecord(row.old_data),
    new_data: newData,
  };
  const lines = describeChange(entry);
  const voidedUse =
    row.table_name === "stock_movements" &&
    row.action === "use" &&
    newData?.voided === true;

  const change = (
    <View style={styles.changeWrap}>
      {lines.length === 0 ? (
        <Text style={styles.meta}>-</Text>
      ) : (
        lines.map((l, i) => {
          const [head, tail] = l.split(" → ");
          return (
            <Text key={i} style={styles.changeLine}>
              {tail === undefined ? (
                l
              ) : (
                <>
                  <Text style={styles.oldValue}>{head}</Text>
                  {" → "}
                  <Text style={styles.newValue}>{tail}</Text>
                </>
              )}
            </Text>
          );
        })
      )}
      {voidedUse ? (
        <View style={styles.voidBadge}>
          <Text style={styles.voidBadgeText}>Đã hủy</Text>
        </View>
      ) : null}
    </View>
  );

  if (wide) {
    return (
      <View style={styles.row}>
        <Text style={[styles.cell, styles.colTime]} numberOfLines={1}>
          {time}
        </Text>
        <Text style={[styles.cell, styles.colWho]}>{who}</Text>
        <Text style={[styles.cell, styles.colWhat]}>{what}</Text>
        <View style={[styles.cell, styles.colChange]}>{change}</View>
        <View style={styles.colAction}>{menu}</View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTop}>
          {time} · {who}
        </Text>
        {menu}
      </View>
      <Text style={styles.cardWhat}>{what}</Text>
      {change}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16 },
  inner: { width: "100%", maxWidth: 1200, alignSelf: "center", gap: 12 },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  searchWrap: {
    flex: 1,
    minWidth: 180,
    maxWidth: 320,
  },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: c.ink,
    backgroundColor: c.surface,
  },
  selectTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  selectText: { fontSize: 14, fontWeight: "500", color: c.ink, maxWidth: 180 },
  presetGroup: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
    overflow: "hidden",
  },
  presetBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  presetBtnBorder: { borderLeftWidth: 1, borderLeftColor: c.line },
  presetBtnSelected: { backgroundColor: c.accentSoft },
  presetText: { fontSize: 14, color: c.ink },
  presetTextSelected: { color: c.accentDeep, fontWeight: "700" },
  dateField: { width: 110, gap: 4 },
  dateInput: {
    width: 110,
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    color: c.ink,
    backgroundColor: c.surface,
  },
  inputError: { borderColor: c.red },
  fieldError: { color: c.red, fontSize: 13 },
  clearBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  clearText: { fontSize: 14, fontWeight: "600", color: c.accentDeep },
  actionError: { color: c.red, fontSize: 14 },
  state: { padding: 24, alignItems: "center", gap: 12 },
  error: { color: c.red, fontSize: 15, textAlign: "center" },
  retry: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: "center",
  },
  retryText: { color: c.onAccent, fontWeight: "600", fontSize: 15 },
  meta: { fontSize: 13, color: c.muted },
  tableCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    minHeight: 48,
  },
  head: { backgroundColor: c.accentSoft, minHeight: 40 },
  headText: {
    fontSize: 11,
    fontWeight: "700",
    color: c.accentDeep,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  dayRow: {
    backgroundColor: c.bg,
    borderBottomWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dayRowText: { fontSize: 13, fontWeight: "700", color: c.accentDeep },
  cell: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: c.ink,
  },
  // 64 cắt "20:58" thành "20:…" (số 2, 0 rộng hơn 1); số đều độ rộng để giờ nào cũng vừa.
  colTime: { width: 80, fontVariant: ["tabular-nums"] },
  colWho: { flex: 1.2 },
  colWhat: { flex: 2 },
  colChange: { flex: 3 },
  colAction: {
    width: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  changeWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  changeLine: { fontSize: 14, color: c.ink },
  oldValue: { color: c.muted, textDecorationLine: "line-through" },
  newValue: { color: c.accentDeep, fontWeight: "700" },
  voidBadge: {
    backgroundColor: c.redSoft,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  voidBadgeText: { fontSize: 12, fontWeight: "600", color: c.red },
  narrowList: { gap: 12 },
  narrowGroup: { gap: 8 },
  dayHeadingNarrow: { fontSize: 13, fontWeight: "700", color: c.accentDeep },
  card: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 12,
    gap: 4,
    backgroundColor: c.surface,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTop: { fontSize: 13, color: c.muted, flexShrink: 1 },
  cardWhat: { fontSize: 15, fontWeight: "700", color: c.ink },
  modalBackdrop: {
    flex: 1,
    backgroundColor: SCRIM,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: c.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  modalSub: { fontSize: 14, color: c.muted },
  modalInput: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    fontSize: 16,
    color: c.ink,
    backgroundColor: c.surface,
  },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.5 },
}));
