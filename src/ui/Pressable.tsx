import { useMemo, useRef } from "react";
import {
  Animated,
  Pressable as RNPressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { reduceMotionNow } from "./motion";
import { pressTarget } from "./pressFeedback";

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

// Nút của app: nhấn thì mờ nhẹ + thu 2% (native driver, không chạy JS mỗi khung).
// Nút có style dạng hàm ({ pressed }) đã tự lo phản hồi: giữ nguyên như Pressable gốc.
// HubSheet và TabBar dùng Pressable gốc vì có chuyển động riêng (Hub: tối ưu khung hình A22).
export function Pressable(props: PressableProps) {
  const { style, onPressIn, onPressOut } = props;
  const p = useRef(new Animated.Value(0)).current;
  const fn = typeof style === "function";
  const flat = fn ? null : StyleSheet.flatten(style as StyleProp<ViewStyle>);
  const reduce = reduceMotionNow();
  const target = pressTarget(flat, reduce);
  const [o0, o1] = target.opacity;
  const scaleTo = target.scale?.[1];
  const feedback = useMemo(
    () => ({
      opacity: p.interpolate({ inputRange: [0, 1], outputRange: [o0, o1] }),
      ...(scaleTo === undefined
        ? null
        : {
            transform: [
              {
                scale: p.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, scaleTo],
                }),
              },
            ],
          }),
    }),
    [p, o0, o1, scaleTo]
  );
  if (fn) return <RNPressable {...props} />;

  const to = (v: 0 | 1) =>
    Animated.timing(p, {
      toValue: v,
      duration: v ? 80 : 160,
      useNativeDriver: true,
    }).start();
  return (
    <AnimatedPressable
      {...props}
      style={[style as StyleProp<ViewStyle>, feedback]}
      onPressIn={(e: GestureResponderEvent) => {
        to(1);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(0);
        onPressOut?.(e);
      }}
    />
  );
}
