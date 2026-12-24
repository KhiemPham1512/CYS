// Mực nước/đá dâng đều theo giờ: hình chạy bằng Animated trên luồng gốc (không vẽ lại React mỗi khung),
// số đọc lúc nào cũng tính lại từ đồng hồ. Dùng cho ca trên tay, màn rót theo vạch và đá.
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Animated, Easing } from "react-native";
import { Text } from "../../ui/Text";

export type Rise = {
  value: Animated.Value;
  now: () => number;
  start: () => void; // dâng tiếp từ mức đang có
  stop: () => void;
  set: (v: number) => void;
};

export function useRise(rate: number, max: number, initial = 0): Rise {
  const value = useRef(new Animated.Value(initial)).current;
  const from = useRef(initial);
  const since = useRef<number | undefined>(undefined); // đang dâng từ lúc nào
  const set = (v: number) => {
    since.current = undefined;
    from.current = v;
    value.stopAnimation();
    value.setValue(v);
  };
  const now = () =>
    since.current === undefined
      ? from.current
      : Math.min(
          max,
          from.current + ((Date.now() - since.current) / 1000) * rate
        );
  useEffect(() => () => value.stopAnimation(), [value]);
  return {
    value,
    now,
    set,
    stop: () => set(now()),
    start: () => {
      if (since.current !== undefined) return;
      since.current = Date.now();
      Animated.timing(value, {
        toValue: max,
        duration: ((max - from.current) / rate) * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    },
  };
}

/** Con số chạy theo mực đang dâng: chỉ dòng chữ này vẽ lại. */
export function RiseText({
  rise,
  target,
  step = 10,
  ...text
}: { rise: Rise; target?: number; step?: number } & Omit<
  ComponentProps<typeof Text>,
  "children"
>) {
  const read = () => Math.round(rise.now() / step) * step;
  const [shown, setShown] = useState(read);
  const live = useRef(read);
  live.current = read;
  useEffect(() => {
    const id = setInterval(() => setShown(live.current()), 80);
    return () => clearInterval(id);
  }, []);
  return (
    <Text {...text}>
      {target === undefined ? `${shown}` : `${shown} / ${target}`}
    </Text>
  );
}
