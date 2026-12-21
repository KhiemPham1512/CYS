// Bản xem thử của phiên G12 (mở bằng ?brewdev=shell trên web khi phát triển): cả luồng vỏ game với dữ liệu
// hư cấu, đổi vai trò và trạng thái tải; ghi vị trí khay chỉ giả lập, không gọi máy chủ.
import { useMemo, useState } from "react";
import { View } from "react-native";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../recipes/fixtures";
import { DEFAULT_TOPPING_LAYOUT } from "../../recipes/ingredients";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { BrewScreen, type BrewData } from "../BrewScreen";
import { Result } from "./Result";

type Mode = "ok" | "empty" | "error" | "slow";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function loader(mode: Mode) {
  return async (): Promise<BrewData> => {
    await wait(mode === "slow" ? 3000 : 200);
    if (mode === "error")
      throw new Error("Không tải được Công thức. Kiểm tra mạng rồi thử lại.");
    return {
      recipes: mode === "empty" ? [] : FIXTURE_RECIPES,
      toppingDoses: FIXTURE_DOSES,
      layout: [...DEFAULT_TOPPING_LAYOUT],
    };
  };
}

async function fakeSave() {
  await wait(600);
}

export function ShellPreview() {
  const [admin, setAdmin] = useState(true);
  const [mode, setMode] = useState<Mode>("ok");
  const [result, setResult] = useState(false);
  const load = useMemo(() => loader(mode), [mode]);
  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        paddingHorizontal: 10,
        minHeight: 36,
        justifyContent: "center",
        borderRadius: 8,
        borderWidth: 1,
        backgroundColor: on ? "#BE356B" : "#FFFFFF",
        borderColor: "#BE356B",
      }}
    >
      <Text style={{ color: on ? "#FFFFFF" : "#BE356B", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, minHeight: 760 }}>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, padding: 8 }}
      >
        {chip("Quản trị quán", admin, () => setAdmin(true))}
        {chip("Nhân viên", !admin, () => setAdmin(false))}
        {(["ok", "empty", "error", "slow"] as const).map((m) =>
          chip(
            { ok: "Có món", empty: "Rỗng", error: "Lỗi", slow: "Tải chậm" }[m],
            mode === m && !result,
            () => {
              setMode(m);
              setResult(false);
            }
          )
        )}
        {chip("Kết quả", result, () => setResult(true))}
      </View>
      {result ? (
        <Result
          result={{
            difficulty: "vua",
            score: 520,
            served: 9,
            mistakes: 3,
            stars: 2,
          }}
          isRecord
          onAgain={() => setResult(false)}
          onHome={() => setResult(false)}
        />
      ) : (
        <BrewScreen
          key={`${admin}-${mode}`}
          branchId="quan-mau"
          isAdmin={admin}
          onOpenRecipes={() => alert("Mở Sổ công thức (G14 nối)")}
          load={load}
          saveLayout={fakeSave}
        />
      )}
    </View>
  );
}
