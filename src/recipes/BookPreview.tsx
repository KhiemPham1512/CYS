// Bản xem thử Sổ công thức (?brewdev=book trên web khi phát triển): đổi nguồn dữ liệu để xem đủ trạng thái.
import { useState } from "react";
import { View } from "react-native";
import { Chip } from "../catalog/ItemPlacement";
import { loadRecipes } from "./api";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "./fixtures";
import { RecipeBookScreen } from "./RecipeBookScreen";

const FIXTURE = { recipes: FIXTURE_RECIPES, toppingDoses: FIXTURE_DOSES };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SOURCES = {
  "Dữ liệu mẫu": async () => FIXTURE,
  // Chưa đăng nhập thì RLS trả rỗng: dùng dữ liệu mẫu.
  "Máy chủ": async () => {
    const b = await loadRecipes();
    return b.recipes.length ? b : FIXTURE;
  },
  "Đang tải": async () => {
    await wait(5000);
    return FIXTURE;
  },
  Rỗng: async () => ({ recipes: [], toppingDoses: [] }),
  Lỗi: async () => {
    await wait(300);
    throw new Error("Không tải được Công thức. Kiểm tra mạng rồi thử lại.");
  },
};
type Source = keyof typeof SOURCES;

export function BookPreview() {
  const [src, setSrc] = useState<Source>("Dữ liệu mẫu");
  return (
    <View style={{ flex: 1, minHeight: 640 }}>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 16 }}
      >
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <Chip
            key={k}
            label={k}
            selected={k === src}
            onPress={() => setSrc(k)}
          />
        ))}
      </View>
      <RecipeBookScreen key={src} load={SOURCES[src]} />
    </View>
  );
}
