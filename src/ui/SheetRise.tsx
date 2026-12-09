import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";
import { reduceMotionNow } from "./motion";

// Thẻ trong Modal nền mờ: Modal để animationType="fade" (nền chỉ mờ dần, không trượt theo),
// thẻ trượt lên 28px ("rise") hoặc phóng từ 96% ("pop", hộp xác nhận) trong 220 ms.
// Giảm chuyển động: chỉ còn phần mờ của Modal.
export function SheetRise({
  style,
  children,
  pop,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  pop?: boolean;
}) {
  const reduce = reduceMotionNow();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v]);
  const transform = pop
    ? [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }]
    : [
        {
          translateY: v.interpolate({
            inputRange: [0, 1],
            outputRange: [28, 0],
          }),
        },
      ];
  return (
    <Animated.View style={[style, { transform }]}>{children}</Animated.View>
  );
}
