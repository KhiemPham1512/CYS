// Cài đặt game (nhớ trên máy): nhạc, âm thanh, âm lượng, rung; vị trí 9 khay topping của Chi nhánh.
import { Switch, View } from "react-native";
import type { IngredientId } from "../../recipes/ingredients";
import { switchTrack, themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { useTheme } from "../../theme/ThemeContext";
import { Glyph } from "../../ui/icons";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { BrewSettings } from "../storage";
import { ToppingLayoutEditor } from "./ToppingLayoutEditor";
import { ShellPage, shellStyles } from "./ui";

const STEP = 0.1;

export function Settings({
  settings,
  onChange,
  layout,
  isAdmin,
  onSaveLayout,
  onClose,
}: {
  settings: BrewSettings;
  onChange: (s: BrewSettings) => void;
  layout: IngredientId[] | null; // null: chưa tải được dữ liệu quán
  isAdmin: boolean;
  onSaveLayout: (layout: IngredientId[]) => Promise<void>;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const set = (patch: Partial<BrewSettings>) =>
    onChange({ ...settings, ...patch });
  const pct = Math.round(settings.volume * 100);
  const vol = (d: number) =>
    set({
      volume:
        Math.round(Math.min(1, Math.max(0, settings.volume + d)) * 10) / 10,
    });

  const row = (label: string, key: "music" | "sfx" | "vibrate") => (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={settings[key]}
        onValueChange={(v) => set({ [key]: v })}
        trackColor={switchTrack()}
        accessibilityLabel={label}
      />
    </View>
  );
  const stepBtn = (d: number, icon: "minus" | "plus", label: string) => {
    const off = d < 0 ? pct <= 0 : pct >= 100;
    return (
      <Pressable
        onPress={() => vol(d)}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.step, off && { opacity: 0.4 }]}
      >
        <Glyph name={icon} color={palette.accentDeep} size={22} />
      </Pressable>
    );
  };

  return (
    <ShellPage title="Cài đặt" onClose={onClose}>
      <View style={shellStyles.card}>
        {row("Nhạc", "music")}
        {row("Âm thanh", "sfx")}
        <View style={styles.row}>
          <Text style={styles.label}>Âm lượng</Text>
          <View style={styles.stepper}>
            {stepBtn(-STEP, "minus", "Nhỏ hơn")}
            <Text style={styles.value} accessibilityLiveRegion="polite">
              {pct}%
            </Text>
            {stepBtn(STEP, "plus", "To hơn")}
          </View>
        </View>
        {row("Rung", "vibrate")}
      </View>
      {layout ? (
        <ToppingLayoutEditor
          layout={layout}
          editable={isAdmin}
          onSave={onSaveLayout}
        />
      ) : (
        <View style={shellStyles.card}>
          <Text style={shellStyles.cardTitle}>Vị trí khay topping</Text>
          <Text style={shellStyles.muted}>
            Chưa tải được vị trí khay của quán. Về màn chờ bấm Thử lại.
          </Text>
        </View>
      )}
    </ShellPage>
  );
}

const styles = themedStyles((c: Palette) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  label: { fontSize: 16, color: c.ink },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: c.accentDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    minWidth: 48,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: c.ink,
  },
}));
