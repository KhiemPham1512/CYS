import { useEffect, useRef } from "react";
import { Animated, PanResponder, View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { useReduceMotion } from "./motion";
import { swipeDismiss } from "./swipe";
import { Text } from "./Text";

const SHOW_MS = 5000;

// Ô thông báo ngắn: tự ẩn sau 5 s hoặc vuốt ngang để tắt. Đổi `lines` (mảng mới) thì đếm lại từ đầu.
export function Toast({
  lines,
  onClose,
}: {
  lines: string[];
  onClose: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  // PanResponder tạo một lần nên đọc bản mới nhất qua ref.
  const latest = useRef({ onClose, reduceMotion });
  latest.current = { onClose, reduceMotion };

  // shortcut: đồng hồ 5 s vẫn chạy khi đang kéo nên ô có thể tắt giữa chừng; cần thì dừng đồng hồ lúc nhận chạm.
  useEffect(() => {
    x.setValue(0);
    const t = setTimeout(onClose, SHOW_MS);
    return () => {
      clearTimeout(t);
      x.stopAnimation();
    };
  }, [lines, onClose, x]);

  const back = () =>
    Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
  const pan = useRef(
    PanResponder.create({
      // Ô không có gì để bấm nên nhận cú chạm ngay từ đầu (react-native-web chỉ giao cử chỉ kéo cho khung đã nhận chạm).
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => x.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const dir = swipeDismiss(g.dx, g.vx);
        if (dir === 0) return back();
        if (latest.current.reduceMotion) return latest.current.onClose();
        Animated.timing(x, {
          toValue: dir * 500,
          duration: 160,
          useNativeDriver: true,
        }).start(() => latest.current.onClose());
      },
      onPanResponderTerminate: back,
    })
  ).current;

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.box,
        {
          transform: [{ translateX: x }],
          opacity: x.interpolate({
            inputRange: [-200, 0, 200],
            outputRange: [0, 1, 0],
            extrapolate: "clamp",
          }),
        },
      ]}
      accessible
      accessibilityRole="alert"
      accessibilityHint="Vuốt ngang để tắt"
      accessibilityActions={[{ name: "activate", label: "Tắt thông báo" }]}
      onAccessibilityAction={(e) =>
        e.nativeEvent.actionName === "activate" && onClose()
      }
    >
      <View style={styles.text}>
        {lines.map((line, i) => (
          <Text key={i} style={styles.line} selectable={false}>
            {line}
          </Text>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = themedStyles((c: Palette) => ({
  // Nổi ở đầu khung cha (khung cha phải là View chiếm cả màn), đè lên nội dung.
  box: {
    position: "absolute",
    top: 8,
    left: 16,
    right: 16,
    zIndex: 10,
    boxShadow: "0 6px 16px rgba(0, 0, 0, 0.22)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.accentSoft,
  },
  text: { gap: 2 },
  line: { fontSize: 15, color: c.ink, fontVariant: ["tabular-nums"] },
}));
