import { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { Pressable } from "../ui/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TextInput } from "../ui/TextInput";
import { switchTrack, themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import type { ShelfLifeUnit, Tables } from "../lib/database.types";
import { useOnline } from "../lib/useOnline";
import { saveItem, setHidden } from "./api";
import { StorageFields } from "./StorageFields";
import {
  emptyForm,
  inUseSwitchValue,
  type ItemFormValues,
  parseItemForm,
  toFormValues,
} from "./itemFormModel";
import { Chip, PlacementFields, usePlacement } from "./ItemPlacement";

type Props = {
  visible: boolean;
  groups: Tables<"item_groups">[];
  items: Tables<"items">[]; // cả Danh mục: loại của Nhóm và chỗ đứng trên tờ
  initial: Tables<"items"> | null;
  branchId: string;
  onClose: () => void;
  onSaved: () => void;
};

const UNIT_OPTIONS: { unit: ShelfLifeUnit; label: string }[] = [
  { unit: "day", label: "Ngày" },
  { unit: "month", label: "Tháng" },
];

function UnitToggle({
  value,
  onChange,
}: {
  value: ShelfLifeUnit;
  onChange: (unit: ShelfLifeUnit) => void;
}) {
  return (
    <View style={styles.unitGroup} accessibilityRole="radiogroup">
      {UNIT_OPTIONS.map((opt) => {
        const selected = value === opt.unit;
        return (
          <Pressable
            key={opt.unit}
            style={[styles.unitBtn, selected && styles.unitBtnSelected]}
            onPress={() => onChange(opt.unit)}
            accessibilityRole="radio"
            aria-checked={selected}
          >
            <Text
              style={[
                styles.unitBtnText,
                selected && styles.unitBtnTextSelected,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ItemForm({
  visible,
  groups,
  items,
  initial,
  branchId,
  onClose,
  onSaved,
}: Props) {
  const online = useOnline();
  const { top, bottom } = useSafeAreaInsets();
  const sortedGroups = useMemo(
    () =>
      [...groups].sort(
        (a, b) =>
          a.sort_order - b.sort_order || a.name.localeCompare(b.name, "vi")
      ),
    [groups]
  );

  const [values, setValues] = useState<ItemFormValues>(() =>
    initial ? toFormValues(initial) : emptyForm(sortedGroups[0]?.id ?? "")
  );
  const [errors, setErrors] = useState<
    Partial<Record<keyof ItemFormValues, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const place = usePlacement(items, values.group_id, initial);

  // Chỉ đặt lại form khi mở form hoặc đổi món. Không theo dõi groups/items: realtime tải lại
  // Danh mục sẽ tạo mảng mới và xóa mất chữ người dùng đang gõ.
  const defaultGroupId = sortedGroups[0]?.id ?? "";
  const defaultGroupRef = useRef(defaultGroupId);
  defaultGroupRef.current = defaultGroupId;
  const openPlaceRef = useRef(place.open);
  openPlaceRef.current = place.open;
  useEffect(() => {
    if (!visible) return;
    const groupId = initial?.group_id ?? defaultGroupRef.current;
    setValues(initial ? toFormValues(initial) : emptyForm(groupId));
    openPlaceRef.current(groupId);
    setErrors({});
    setSubmitError(null);
    setBusy(false);
  }, [visible, initial]);

  function setField<K extends keyof ItemFormValues>(
    key: K,
    val: ItemFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function updateUnit(
    idx: number,
    patch: Partial<{ name: string; size: string }>
  ) {
    setField(
      "units",
      values.units.map((u, i) => (i === idx ? { ...u, ...patch } : u))
    );
  }

  function pickGroup(groupId: string) {
    setField("group_id", groupId);
    place.changeGroup(groupId);
  }

  async function handleSave() {
    const parsed = parseItemForm(values);
    const placeOk = place.validate();
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    if (!placeOk) return;
    setBusy(true);
    setSubmitError(null);
    const res = await saveItem(branchId, initial?.id ?? null, {
      ...parsed.value,
      ...place.changes(),
    });
    setBusy(false);
    if (res.error) {
      setSubmitError(res.error);
      return;
    }
    onSaved();
  }

  async function handleToggleHidden() {
    if (!initial) return;
    setBusy(true);
    setSubmitError(null);
    const res = await setHidden(initial.id, !initial.is_hidden);
    setBusy(false);
    if (res.error) {
      setSubmitError(res.error);
      return;
    }
    onSaved();
  }

  const actionsDisabled = !online || busy;

  return (
    // Vẽ tràn trên mọi Android (15+ vốn bị ép vậy) rồi tự chừa thanh trạng thái và thanh điều hướng.
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Hộp vẽ tràn nên Android không tự co khi mở bàn phím: tự chừa chỗ để vẫn cuộn tới nút Lưu. */}
      <KeyboardAvoidingView style={styles.container} behavior="padding">
        <View style={[styles.header, { paddingTop: top + 12 }]}>
          <Text style={styles.headerTitle}>
            {initial ? "Sửa Nguyên vật liệu" : "Thêm Nguyên vật liệu"}
          </Text>
          <Pressable
            style={styles.cancelHeaderBtn}
            onPress={onClose}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Hủy</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 40 + bottom },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Tên *</Text>
          <TextInput
            style={styles.input}
            value={values.name}
            onChangeText={(t) => setField("name", t)}
          />
          {errors.name && <Text style={styles.error}>{errors.name}</Text>}

          <Text style={styles.label}>Tên tiếng Trung</Text>
          <TextInput
            style={styles.input}
            value={values.name_zh}
            onChangeText={(t) => setField("name_zh", t)}
          />

          <Text style={styles.label}>Nhóm *</Text>
          <View style={styles.chipRow} accessibilityRole="radiogroup">
            {sortedGroups.map((g) => (
              <Chip
                key={g.id}
                selected={values.group_id === g.id}
                label={g.name}
                onPress={() => pickGroup(g.id)}
              />
            ))}
          </View>
          {errors.group_id && (
            <Text style={styles.error}>{errors.group_id}</Text>
          )}

          <PlacementFields place={place} />

          <Text style={styles.label}>Đơn vị tính *</Text>
          <TextInput
            style={styles.input}
            value={values.unit}
            onChangeText={(t) => setField("unit", t)}
          />
          {errors.unit && <Text style={styles.error}>{errors.unit}</Text>}

          <Text style={styles.label}>Đơn vị tính (tiếng Trung)</Text>
          <TextInput
            style={styles.input}
            value={values.unit_zh}
            onChangeText={(t) => setField("unit_zh", t)}
          />

          <Text style={styles.label}>
            Quy cách thùng (số Đơn vị tính / thùng)
          </Text>
          <TextInput
            style={styles.input}
            value={values.case_size}
            onChangeText={(t) => setField("case_size", t)}
            keyboardType="number-pad"
          />
          {errors.case_size && (
            <Text style={styles.error}>{errors.case_size}</Text>
          )}

          <Text style={styles.label}>Đơn vị khác</Text>
          <Text style={styles.hint}>
            Gõ số lượng kèm tên đơn vị, vd 2,5kg hoặc 3 cây
          </Text>
          {values.units.map((u, idx) => (
            <View key={idx} style={styles.durationRow}>
              <Text style={[styles.unitBtnText, styles.extraLabel]}>
                {`1 ${values.unit.trim() || "đơn vị"} =`}
              </Text>
              <TextInput
                style={[styles.input, styles.extraSizeInput]}
                value={u.size}
                onChangeText={(t) => updateUnit(idx, { size: t })}
                keyboardType="decimal-pad"
              />
              <TextInput
                style={[styles.input, styles.extraNameInput]}
                value={u.name}
                onChangeText={(t) => updateUnit(idx, { name: t })}
                placeholder="kg, cây"
                maxLength={12}
              />
              <Pressable
                style={styles.unitBtn}
                onPress={() =>
                  setField(
                    "units",
                    values.units.filter((_, i) => i !== idx)
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Xóa đơn vị"
              >
                <Text style={styles.unitBtnText}>Xóa</Text>
              </Pressable>
            </View>
          ))}
          {values.units.length < 3 && (
            <Pressable
              style={styles.unitBtn}
              onPress={() =>
                setField("units", [...values.units, { name: "", size: "" }])
              }
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>+ Thêm đơn vị</Text>
            </Pressable>
          )}
          {errors.units && <Text style={styles.error}>{errors.units}</Text>}

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Theo dõi Ngày sản xuất</Text>
            <Switch
              value={values.track_mfg_date}
              onValueChange={(val) => setField("track_mfg_date", val)}
              trackColor={switchTrack()}
            />
          </View>

          <Text style={styles.label}>Thời hạn sử dụng (từ Ngày sản xuất)</Text>
          <View style={styles.durationRow}>
            <TextInput
              style={[styles.input, styles.durationInput]}
              value={values.shelf_life}
              onChangeText={(t) => setField("shelf_life", t)}
              keyboardType="number-pad"
            />
            <UnitToggle
              value={values.shelf_life_unit}
              onChange={(u) => setField("shelf_life_unit", u)}
            />
          </View>
          {errors.shelf_life && (
            <Text style={styles.error}>{errors.shelf_life}</Text>
          )}

          <Text style={styles.label}>Hạn kể từ ngày nhập (ngày)</Text>
          <TextInput
            style={styles.input}
            value={values.shelf_life_from_receipt_days}
            onChangeText={(t) => setField("shelf_life_from_receipt_days", t)}
            keyboardType="number-pad"
          />
          {errors.shelf_life_from_receipt_days && (
            <Text style={styles.error}>
              {errors.shelf_life_from_receipt_days}
            </Text>
          )}

          <Text style={styles.label}>Hạn sau khui/rã đông</Text>
          <View style={styles.durationRow}>
            <TextInput
              style={[styles.input, styles.durationInput]}
              value={values.shelf_life_after_open}
              onChangeText={(t) => {
                setField("shelf_life_after_open", t);
                if (t.trim() === "") setField("track_in_use", null);
              }}
              keyboardType="number-pad"
            />
            <UnitToggle
              value={values.shelf_life_after_open_unit}
              onChange={(u) => setField("shelf_life_after_open_unit", u)}
            />
          </View>
          {errors.shelf_life_after_open && (
            <Text style={styles.error}>{errors.shelf_life_after_open}</Text>
          )}

          {values.shelf_life_after_open.trim() !== "" && (
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Theo dõi Đang dùng</Text>
              <Switch
                value={inUseSwitchValue(values)}
                onValueChange={(val) => setField("track_in_use", val)}
                trackColor={switchTrack()}
              />
            </View>
          )}

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Ghi theo %</Text>
            <Switch
              value={values.record_by_percent}
              onValueChange={(val) => setField("record_by_percent", val)}
              trackColor={switchTrack()}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              Không cần kiểm kho (ngừng bán)
            </Text>
            <Switch
              value={values.skip_count}
              onValueChange={(val) => setField("skip_count", val)}
              trackColor={switchTrack()}
            />
          </View>

          <StorageFields
            value={values.storage}
            onChange={(next) => setField("storage", next)}
            error={errors.storage}
            editable={!busy}
          />

          {!online && (
            <Text style={styles.offlineNote} accessibilityRole="alert">
              Mất mạng — không lưu được
            </Text>
          )}
          {submitError && <Text style={styles.error}>{submitError}</Text>}

          <View style={styles.actions}>
            <Pressable
              style={[
                styles.primaryButton,
                actionsDisabled && styles.buttonDisabled,
              ]}
              disabled={actionsDisabled}
              onPress={handleSave}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                {busy ? "Đang lưu…" : "Lưu"}
              </Text>
            </Pressable>

            {initial && (
              <Pressable
                style={[
                  styles.secondaryButton,
                  actionsDisabled && styles.buttonDisabled,
                ]}
                disabled={actionsDisabled}
                onPress={handleToggleHidden}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>
                  {initial.is_hidden ? "Hiện lại món" : "Ẩn món"}
                </Text>
              </Pressable>
            )}

            <Pressable
              style={styles.cancelButton}
              onPress={onClose}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, backgroundColor: c.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  cancelHeaderBtn: { minHeight: 44, justifyContent: "center", padding: 8 },
  cancelText: { color: c.accentDeep, fontSize: 16, fontWeight: "600" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 10 }, // paddingBottom tính theo thanh điều hướng ở chỗ dùng
  label: { fontSize: 14, fontWeight: "600", color: c.ink, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: c.ink,
  },
  durationRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  durationInput: { flex: 1 },
  extraSizeInput: { width: 64 },
  // minWidth 0: ô nhập trên web có bề rộng mặc định, không co thì đẩy nút Xóa ra ngoài màn hẹp.
  extraNameInput: { flex: 1, minWidth: 0 },
  extraLabel: { flexShrink: 0 },
  hint: { fontSize: 13, color: c.ink, opacity: 0.7 },
  unitGroup: { flexDirection: "row", gap: 6 },
  unitBtn: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: c.surface,
  },
  unitBtnSelected: {
    backgroundColor: c.accentDeep,
    borderColor: c.accentDeep,
  },
  unitBtnText: { fontSize: 14, fontWeight: "600", color: c.ink },
  unitBtnTextSelected: { color: c.onAccent },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    marginTop: 4,
  },
  switchLabel: { fontSize: 15, fontWeight: "600", color: c.ink, flex: 1 },
  error: { color: c.red, fontSize: 13 },
  offlineNote: {
    color: c.red,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 8,
  },
  actions: { gap: 10, marginTop: 12 },
  primaryButton: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  primaryButtonText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  secondaryButton: {
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  secondaryButtonText: { color: c.accentDeep, fontSize: 16, fontWeight: "600" },
  cancelButton: {
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  buttonDisabled: { opacity: 0.5 },
}));
