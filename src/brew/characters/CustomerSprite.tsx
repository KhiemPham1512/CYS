// Hình khách (ảnh tách nền + đồ vẽ + hình dán theo tâm trạng). Bản giữ chỗ; phiên G7 thay phần thân.
import { View } from "react-native";
import { Text } from "../../ui/Text";
import type { Mood } from "../engine/types";

export function CustomerSprite({
  characterId,
  mood,
  size = 96,
}: {
  characterId: string;
  mood: Mood;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#f4e3c1",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: 10 }}>
        {characterId}
        {"\n"}
        {mood}
      </Text>
    </View>
  );
}
