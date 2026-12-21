// Lưới 3×3 vị trí khay topping của Chi nhánh. Quản trị quán: chạm hai khay để đổi chỗ rồi Lưu lên máy chủ.
// Nhân viên: chỉ xem (khay trong game xếp theo lưới này).
import { useState } from "react";
import { View } from "react-native";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { IngredientIcon } from "../art";
import { swapTiles } from "./setup";
import { ShellButton, shellStyles } from "./ui";

export function ToppingLayoutEditor({
  layout,
  editable,
  onSave,
}: {
  layout: IngredientId[];
  editable: boolean;
  onSave: (layout: IngredientId[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState(layout);
  const [picked, setPicked] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = draft.some((id, i) => id !== layout[i]);

  const tap = (i: number) => {
    setMsg(null);
    if (picked === null) return setPicked(i);
    if (picked !== i) setDraft(swapTiles(draft, picked, i));
    setPicked(null);
  };
  const save = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setMsg({ ok: true, text: "Đã lưu vị trí khay." });
    } catch (e) {
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : "Không lưu được vị trí khay.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={shellStyles.card}>
      <Text style={shellStyles.cardTitle}>Vị trí khay topping</Text>
      <Text style={shellStyles.muted}>
        {editable
          ? "Chạm hai khay để đổi chỗ."
          : "Chỉ Quản trị quán đổi được vị trí khay."}
      </Text>
      <View style={styles.grid}>
        {draft.map((id, i) => {
          const on = picked === i;
          const name = INGREDIENTS[id].name;
          const tile = (
            <>
              <IngredientIcon id={id} size={40} />
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
            </>
          );
          return editable ? (
            <Pressable
              key={id}
              onPress={() => tap(i)}
              accessibilityRole="button"
              accessibilityLabel={`Khay ${i + 1}: ${name}`}
              accessibilityState={{ selected: on }}
              style={[styles.tile, on && styles.tileOn]}
            >
              {tile}
            </Pressable>
          ) : (
            <View key={id} style={styles.tile}>
              {tile}
            </View>
          );
        })}
      </View>
      {msg && (
        <Text style={msg.ok ? styles.ok : shellStyles.error}>{msg.text}</Text>
      )}
      {editable && dirty && (
        <ShellButton
          label={saving ? "Đang lưu…" : "Lưu"}
          onPress={save}
          disabled={saving}
        />
      )}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    width: "31%",
    flexGrow: 1,
    minHeight: 92,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  tileOn: { borderColor: c.accentDeep, backgroundColor: c.accentSoft },
  name: { fontSize: 12, textAlign: "center", color: c.ink },
  ok: { fontSize: 15, color: c.green },
}));
