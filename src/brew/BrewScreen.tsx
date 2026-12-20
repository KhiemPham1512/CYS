// Cửa vào game Pha Lẹ Kẻo Trễ (màn chờ → chơi → kết quả). Bản giữ chỗ; phiên G12 thay phần thân.
import { View } from "react-native";
import { Text } from "../ui/Text";

export function BrewScreen(_props: { branchId: string; isAdmin: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Text>Pha Lẹ Kẻo Trễ — đang làm</Text>
    </View>
  );
}
