import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  Easing,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { reduceMotionNow } from "./motion";

const STEP_MS = 40;
const MAX_STEPS = 8;
const ENTER_MS = 240;
const MOVE_MS = 280;
const VALUE_MS = 400;
const enterEase = Easing.bezier(0, 0, 0.38, 0.9);
const moveEase = Easing.bezier(0.2, 0, 0.38, 0.9);

export const still = () =>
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
      easing: enterEase,
      useNativeDriver: true,
    }).start();
  }, [progress, delay, duration]);
  return progress;
}

export function Rise({
  index = 0,
  style,
  children,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const progress = useEnter(index, ENTER_MS);
  return (
    <Animated.View
      style={[
        style,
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
  children,
}: {
  index?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const progress = useEnter(index, VALUE_MS);
  return (
    <Animated.View
      style={[
        style,
        { transform: [{ scaleY: progress }], transformOrigin: "bottom" },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function useGlide(target: number, index: number) {
  const at = useRef(new Animated.Value(still() ? target : 0)).current;
  const delay = useRef(Math.min(index, MAX_STEPS) * STEP_MS);
  useEffect(() => {
    Animated.timing(at, {
      toValue: target,
      duration: still() ? 0 : VALUE_MS,
      delay: still() ? 0 : delay.current,
      easing: moveEase,
      useNativeDriver: true,
    }).start();
    delay.current = 0;
  }, [at, target]);
  return at;
}

export function Column({
  share,
  height,
  index = 0,
  style,
}: {
  share: number;
  height: number;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const at = useGlide(share, index);
  return (
    <View style={{ height, overflow: "hidden", alignSelf: "stretch" }}>
      <Animated.View
        style={[
          { height, alignSelf: "center", width: "100%" },
          style,
          {
            transform: [
              {
                translateY: at.interpolate({
                  inputRange: [0, 1],
                  outputRange: [height, 0],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

export function Level({
  share,
  height,
  style,
  children,
}: {
  share: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const at = useGlide(share, 0);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          transform: [
            {
              translateY: at.interpolate({
                inputRange: [0, 1],
                outputRange: [height, 0],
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

export function Stretch({
  share,
  index = 0,
  style,
}: {
  share: number;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const at = useGlide(share, index);
  return (
    <Animated.View
      style={[style, { transform: [{ scaleX: at }], transformOrigin: "left" }]}
    />
  );
}

export function Slot({
  top,
  glide,
  children,
}: {
  top: number;
  glide: boolean;
  children: ReactNode;
}) {
  const shift = useRef(new Animated.Value(0)).current;
  const last = useRef(top);
  useLayoutEffect(() => {
    const from = last.current;
    last.current = top;
    if (from === top || !glide || still()) return;
    shift.setValue(from - top);
    Animated.timing(shift, {
      toValue: 0,
      duration: MOVE_MS,
      easing: moveEase,
      useNativeDriver: true,
    }).start();
  }, [shift, top, glide]);
  return (
    <Animated.View style={{ transform: [{ translateY: shift }] }}>
      {children}
    </Animated.View>
  );
}

type Box = { x: number; width: number };

export function Marker({
  box,
  style,
}: {
  box: Box;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useRef(new Animated.Value(1)).current;
  const [move, setMove] = useState({ from: box, to: box });
  const { x, width } = box;
  useLayoutEffect(() => {
    setMove((m) =>
      m.to.x === x && m.to.width === width
        ? m
        : { from: m.to, to: { x, width } }
    );
    if (still()) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: MOVE_MS,
      easing: moveEase,
      useNativeDriver: true,
    }).start();
  }, [progress, x, width]);
  const between = (from: number, to: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          position: "absolute",
          left: 0,
          width: move.to.width,
          transformOrigin: "left",
          transform: [
            { translateX: between(move.from.x, move.to.x) },
            { scaleX: between(move.from.width / move.to.width, 1) },
          ],
        },
      ]}
    />
  );
}

export function useCountUp(value: number): number {
  const [shown, setShown] = useState(() => (still() ? value : 0));
  const current = useRef(shown);
  useEffect(() => {
    const from = current.current;
    const show = (next: number) => {
      current.current = next;
      setShown(next);
    };
    if (from === value) return;
    if (still()) return show(value);
    const start = Date.now();
    let frame = requestAnimationFrame(function tick() {
      const passed = Math.min(1, (Date.now() - start) / VALUE_MS);
      const eased = 1 - (1 - passed) ** 3;
      show(passed === 1 ? value : Math.round(from + (value - from) * eased));
      if (passed < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}
