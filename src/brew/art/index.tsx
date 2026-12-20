// API hình của quầy và nguyên liệu. Bản giữ chỗ (khối màu + chữ); phiên G6 thay phần thân,
// giữ nguyên tên export và props (được thêm prop tùy chọn).
import { View } from "react-native";
import { Text } from "../../ui/Text";
import {
  INGREDIENTS,
  type IngredientId,
  type StationId,
  type ZoneId,
} from "../../recipes/ingredients";
import type { Cup } from "../engine/types";

export function IngredientIcon({
  id,
  size = 40,
}: {
  id: IngredientId;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        backgroundColor: "#ddd",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: 9 }} numberOfLines={2}>
        {INGREDIENTS[id].name}
      </Text>
    </View>
  );
}

/** Vẽ ly theo những gì đã làm (cup.done): đá, các lớp nước, topping, tem, nắp, đã ép. */
export function CupArt({
  cup,
  width,
  targetMark,
}: {
  cup: Cup;
  width: number;
  targetMark?: number;
}) {
  return (
    <View
      style={{
        width,
        height: width * 1.5,
        borderWidth: 2,
        borderColor: "#999",
        borderRadius: 6,
      }}
    >
      <Text style={{ fontSize: 10 }}>
        {cup.size} · {cup.done.length} bước
        {targetMark ? ` · vạch ${targetMark}` : ""}
      </Text>
    </View>
  );
}

/** Nền của một khu quầy. */
export function ZoneBackdrop({
  zone,
  width,
  height,
}: {
  zone: ZoneId;
  width: number;
  height: number;
}) {
  return (
    <View style={{ width, height, backgroundColor: "#eef" }}>
      <Text>{zone}</Text>
    </View>
  );
}

/** Hình một trạm (tủ, ngăn, máy) ở trạng thái mở/đóng. */
export function StationArt({
  station,
  open = false,
  width,
  height,
}: {
  station: StationId;
  open?: boolean;
  width: number;
  height: number;
}) {
  return (
    <View
      style={{
        width,
        height,
        backgroundColor: open ? "#cfe" : "#ccc",
        borderRadius: 8,
      }}
    >
      <Text style={{ fontSize: 10 }}>{station}</Text>
    </View>
  );
}
