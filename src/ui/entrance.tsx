import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Platform,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { reduceMotionNow } from "./motion";

const STEP_MS = 40;
const MAX_STEPS = 8;
const COUNT_MS = 500;

const still = () =>
  Platform.OS === "web"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : reduceMotionNow();

function useEnter(index: number, duration: number) {
  const progress = useRef(new Animated.Value(still() ? 1 : 0)).current;
  const delay = useRef(Math.min(index, MAX_STEPS) * STEP_MS).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      useNativeDriver: true,
    }).start();
  }, [progress, delay, duration]);
  return progress;
}

export function Rise({
  index = 0,
  style,
  hoverStyle,
  children,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
  hoverStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const progress = useEnter(index, 260);
  const [hovered, setHovered] = useState(false);
  return (
    <Animated.View
      onPointerEnter={hoverStyle ? () => setHovered(true) : undefined}
      onPointerLeave={hoverStyle ? () => setHovered(false) : undefined}
      style={[
        style,
        hovered && hoverStyle,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function Grow({
  index = 0,
  style,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useEnter(index, 340);
  return (
    <Animated.View
      style={[
        style,
        { transform: [{ scaleY: progress }], transformOrigin: "bottom" },
      ]}
    />
  );
}

export function useCountUp(value: number): number {
  const [progress, setProgress] = useState(() => (still() ? 1 : 0));
  useEffect(() => {
    if (still()) return;
    const start = Date.now();
    let frame = requestAnimationFrame(function tick() {
      const next = Math.min(1, (Date.now() - start) / COUNT_MS);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return progress === 1 ? value : Math.round(value * progress);
}
