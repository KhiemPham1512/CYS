import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { TextInput } from "../ui/TextInput";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { confirmAction } from "../ui/confirm";
import type { Tables } from "../lib/database.types";
import { planReturn, type ReturnPlan } from "../orders/receiving";
import { returnDamaged } from "../orders/receivingApi";
import { ReasonField } from "../components/ReasonField";
import { lotKey, lotLabel } from "./expiry";
import type { Lot } from "./ledger";
import { formatQty, parseQty, qtyOptsOf } from "./qty";

type Props = {
  item: Tables<"items">;
  lots: Lot[];
  online: boolean;
};

// Trả hàng hư sau khi đã vào kho: chọn Lô, nhập số; kho trừ đúng Lô và số đó sang Chờ nhà cung cấp.
export function ReturnDamagedPanel({ item, lots, online }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [qtyInput, setQtyInput] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const opts = qtyOptsOf(item);
  const fmt = (q: number) =>
    formatQty(q, { ...opts, unit: item.unit, splitCases: false });
  const lot = lots.find((l) => lotKey(l) === chosen);

  if (lots.length === 0)
    return <Text style={styles.meta}>Chưa có tồn kho để trả.</Text>;

  const ask = () => {
    if (saving) return;
    const parsed = parseQty(qtyInput, opts);
    if (!parsed.ok) return setError(parsed.error);
    const plan = planReturn(lot, parsed.value);
    if (!plan.ok) return setError(plan.error);
    if (!reason.trim()) return setError("Cần ghi lý do hàng hư");
    confirmAction({
      title: `Trả ${fmt(plan.qty)} ${item.name}?`,
      message: `Trừ khỏi Lô "${lot ? lotLabel(lot, item) : ""}", chuyển sang Hàng thiếu chờ nhà cung cấp bù.`,
      confirmText: "Trả",
      destructive: true,
      onConfirm: () => void save(plan),
    });
  };

  const save = async (plan: Extract<ReturnPlan, { ok: true }>) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setDone(null);
    const { error: err } = await returnDamaged(
      item.id,
      plan.qty,
      plan.mfgDate,
      plan.enteredOn,
      reason.trim()
    );
    setSaving(false);
    if (err) return setError(err);
    setDone(`Đã trả ${fmt(plan.qty)}, chuyển sang tab Hàng thiếu chờ đền.`);
    setQtyInput("");
    setReason("");
    setChosen(null);
  };

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Chọn Lô bị hư</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {lots.map((l) => {
          const selected = lotKey(l) === chosen;
          return (
            <Pressable
              key={lotKey(l)}
              style={[styles.chip, selected && styles.chipOn]}
              onPress={() => {
                setChosen(lotKey(l));
                setError(null);
                setDone(null);
              }}
              accessibilityRole="radio"
              aria-checked={selected}
            >
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>
                {lotLabel(l, item)}: {fmt(l.qty)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        style={styles.input}
        placeholder="Số lượng hàng hư"
        value={qtyInput}
        onChangeText={(t) => {
          setQtyInput(t);
          setError(null);
        }}
      />
      <Text style={styles.label}>Lý do (bắt buộc)</Text>
      <ReasonField
        value={reason}
        onChange={(t) => {
          setReason(t);
          setError(null);
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {done ? <Text style={styles.ok}>{done}</Text> : null}
      <Pressable
        style={[styles.save, (!online || saving) && styles.disabled]}
        disabled={!online || saving}
        onPress={ask}
        accessibilityRole="button"
      >
        <Text style={styles.saveText}>
          {saving ? "Đang lưu…" : "Trả nhà cung cấp"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  box: { gap: 8 },
  meta: { fontSize: 13, color: c.muted },
  label: { fontSize: 14, fontWeight: "600", color: c.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  chipOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  chipText: { fontSize: 14, color: c.ink },
  chipTextOn: { color: c.onAccent },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    backgroundColor: c.surface,
  },
  error: { color: c.red, fontSize: 14 },
  ok: { color: c.accentDeep, fontSize: 14, fontWeight: "600" },
  save: {
    backgroundColor: c.amber,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  disabled: { opacity: 0.5 },
  saveText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
}));
