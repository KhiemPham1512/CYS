import { View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";
import {
  MAX_STORAGE_CELL,
  MAX_STORAGE_TEXT,
  STORAGE_PLACES,
  STORAGE_STATES,
  type StorageForm,
  type StoragePlace,
  type StorageState,
} from "./storage";

type Props = {
  value: StorageForm;
  onChange: (next: StorageForm) => void;
  error?: string;
  editable: boolean;
};

export function StorageFields({ value, onChange, error, editable }: Props) {
  function updateCell(state: StorageState, place: StoragePlace, text: string) {
    onChange({
      ...value,
      [state]: { ...value[state], [place]: text },
    });
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Bảo quản</Text>

      <Text style={styles.label}>Lượng dùng</Text>
      <TextInput
        style={[
          styles.input,
          styles.multilineInput,
          !editable && styles.disabled,
        ]}
        value={value.usage}
        onChangeText={(t) => onChange({ ...value, usage: t })}
        multiline
        maxLength={MAX_STORAGE_TEXT}
        editable={editable}
        placeholderTextColor={placeholderColor}
        accessibilityLabel="Lượng dùng"
      />

      <View style={styles.grid}>
        <View style={styles.gridRow}>
          <View style={styles.placeCol} />
          {STORAGE_STATES.map((state) => (
            <View key={state.key} style={styles.stateHeaderCol}>
              <Text style={styles.colHeader}>{state.label}</Text>
            </View>
          ))}
        </View>

        {STORAGE_PLACES.map((place) => (
          <View key={place.key} style={styles.gridRow}>
            <View style={styles.placeCol}>
              <Text style={styles.placeLabel}>{place.label}</Text>
              <Text style={styles.placeTemp}>{place.temp}</Text>
            </View>
            {STORAGE_STATES.map((state) => (
              <TextInput
                key={state.key}
                style={[styles.cellInput, !editable && styles.disabled]}
                value={value[state.key][place.key]}
                onChangeText={(t) => updateCell(state.key, place.key, t)}
                placeholder="—"
                placeholderTextColor={placeholderColor}
                maxLength={MAX_STORAGE_CELL}
                editable={editable}
                accessibilityLabel={`${place.label} — ${state.label}`}
              />
            ))}
          </View>
        ))}
      </View>

      <Text style={styles.label}>Ghi chú</Text>
      <TextInput
        style={[
          styles.input,
          styles.multilineInput,
          !editable && styles.disabled,
        ]}
        value={value.note}
        onChangeText={(t) => onChange({ ...value, note: t })}
        multiline
        maxLength={MAX_STORAGE_TEXT}
        editable={editable}
        placeholderTextColor={placeholderColor}
        accessibilityLabel="Ghi chú"
      />

      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  );
}

// Placeholder trung tính đọc được trên nền trắng của cả hai chủ đề.
const placeholderColor = "#8A8A8A";

const styles = themedStyles((c: Palette) => ({
  section: {
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: c.line,
    gap: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: c.ink },
  label: { fontSize: 14, fontWeight: "600", color: c.ink, marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: c.ink,
    backgroundColor: c.surface,
  },
  multilineInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  grid: {
    marginTop: 4,
    gap: 8,
  },
  gridRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  placeCol: {
    width: 88,
    flexShrink: 0,
  },
  placeLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: c.ink,
  },
  placeTemp: {
    fontSize: 11,
    color: c.muted,
  },
  stateHeaderCol: {
    flex: 1,
    minWidth: 0,
  },
  colHeader: {
    fontSize: 12,
    fontWeight: "600",
    color: c.muted,
  },
  cellInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
    color: c.ink,
    backgroundColor: c.surface,
  },
  disabled: { opacity: 0.6 },
  error: { color: c.red, fontSize: 13 },
}));
