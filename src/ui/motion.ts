import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

// Dùng cho Animated.loop quanh một Animated.timing: react-native-web 0.21 thấy useNativeDriver: true
// thì giao vòng lặp cho luồng gốc (không có trên web) nên chỉ chạy một lượt rồi đứng.
export const loopNativeDriver = Platform.OS !== "web";

// Khi điện thoại bật "Giảm chuyển động": bỏ nảy/trượt, chỉ còn mờ dần rất ngắn.
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce
    );
    return () => sub.remove();
  }, []);
  return reduce;
}

// Cùng giá trị nhưng đọc tại chỗ, một bộ lắng nghe cho cả app (mỗi nút bấm không tự đăng ký).
// shortcut: lần gọi đầu trả false trong lúc chờ máy trả lời, và nút đã vẽ chỉ đổi khi vẽ lại; đổi cài đặt giữa chừng thì mở lại app.
let reduceNow = false;
let watching = false;
export function reduceMotionNow(): boolean {
  if (!watching) {
    watching = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => (reduceNow = v))
      .catch(() => {});
    AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      reduceNow = v;
    });
  }
  return reduceNow;
}

export const fontFamily = {
  regular: "BeVietnamPro_400Regular",
  medium: "BeVietnamPro_500Medium",
  semi: "BeVietnamPro_600SemiBold",
  bold: "BeVietnamPro_700Bold",
  gameSemi: "Baloo2_600SemiBold",
  gameBold: "Baloo2_800ExtraBold",
};
