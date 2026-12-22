// Bản xem thử của phiên G13a (mở bằng ?brewdev=play trên web khi phát triển): chơi một ca với món hư cấu.
import { useState } from "react";
import { Platform, View } from "react-native";
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { DEFAULT_TOPPING_LAYOUT } from "../../recipes/ingredients";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { useTheme } from "../../theme/ThemeContext";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { ROSTER } from "../characters/roster";
import { DIFFICULTY } from "../engine/config";
import type { Difficulty, ShiftResult } from "../engine/types";
import { PlayScreen } from "./PlayScreen";

const LEVELS: { id: Difficulty; label: string }[] = [
  { id: "de", label: "Dễ" },
  { id: "vua", label: "Vừa" },
  { id: "kho", label: "Khó" },
];

// ?mon=<id món>: chỉ ra một món, để thử đúng nhánh thao tác cần xem.
const only =
  Platform.OS === "web"
    ? new URLSearchParams(window.location.search).get("mon")
    : null;
const RECIPES = only
  ? FIXTURE_RECIPES.filter((r) => r.id === only)
  : FIXTURE_RECIPES;

export function PlayPreview() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [level, setLevel] = useState<Difficulty>("de");
  const [run, setRun] = useState(1);
  const [result, setResult] = useState<ShiftResult | "quit">();
  const setup = {
    config: DIFFICULTY[level],
    recipes: RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: {
      regular: ROSTER.filter((c) => !c.special).map((c) => c.id),
      special: ROSTER.filter((c) => c.special).map((c) => c.id),
    },
    seed: run * 7919,
    toppingLayout: DEFAULT_TOPPING_LAYOUT,
  };
  const restart = (d: Difficulty) => {
    setLevel(d);
    setResult(undefined);
    setRun((r) => r + 1);
  };
  return (
    // Web: khung dọc tối thiểu; điện thoại thấp hơn 760 thì không ép, kẻo tràn xuống dưới thanh điều hướng.
    <View
      style={{
        flex: 1,
        minHeight: Platform.OS === "web" ? 760 : undefined,
        paddingTop: insets.top,
      }}
    >
      <View style={{ flexDirection: "row", gap: 6, padding: 6 }}>
        {LEVELS.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => restart(l.id)}
            accessibilityRole="button"
            style={{
              minHeight: 44,
              paddingHorizontal: 14,
              justifyContent: "center",
              borderRadius: 8,
              borderWidth: 1.5,
              borderColor: palette.accentDeep,
              backgroundColor: level === l.id ? palette.accentSoft : undefined,
            }}
          >
            <Text style={{ color: palette.accentDeep, fontWeight: "600" }}>
              {l.label}
            </Text>
          </Pressable>
        ))}
        {result && (
          <Text style={{ alignSelf: "center", color: palette.ink }}>
            {result === "quit"
              ? "Đã bỏ ca"
              : `Điểm ${result.score} · ${result.served} ly đúng · ${result.mistakes} lỗi · ${result.stars} sao`}
          </Text>
        )}
      </View>
      {!result && (
        // Hàng nút thử đã chừa camera phía trên.
        <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
          <PlayScreen
            key={run}
            setup={setup}
            toppingLayout={setup.toppingLayout}
            onEnd={setResult}
            onQuit={() => setResult("quit")}
            showFps
          />
        </SafeAreaInsetsContext.Provider>
      )}
    </View>
  );
}
