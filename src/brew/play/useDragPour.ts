import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, PanResponder } from "react-native";

export const X_SIZE = 72;

type Point = { x: number; y: number };

export function useDragPour({
  home,
  size,
  xBox,
  isNear,
  start,
  stop,
  finish,
}: {
  home: Point;
  size: { w: number; h: number };
  xBox: Point;
  isNear: (x: number, y: number) => boolean;
  start: () => void;
  stop: () => void;
  finish: () => void;
}) {
  const pos = useRef(new Animated.ValueXY(home)).current;
  const [pouring, setPouring] = useState(false);
  const halt = () => {
    stop();
    setPouring(false);
  };
  const flow = () => {
    start();
    setPouring(true);
  };
  const done = () => {
    halt();
    finish();
  };

  const live = useRef({ home, size, xBox, isNear, flow, halt, done });
  live.current = { home, size, xBox, isNear, flow, halt, done };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      live.current.done();
      return true;
    });
    return () => sub.remove();
  }, []);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const l = live.current;
        const x = l.home.x + g.dx;
        const y = l.home.y + g.dy;
        pos.setValue({ x, y });
        if (l.isNear(x, y)) l.flow();
        else l.halt();
      },
      onPanResponderRelease: (_, g) => {
        const l = live.current;
        l.halt();
        const cx = l.home.x + g.dx + l.size.w / 2;
        const cy = l.home.y + g.dy + l.size.h / 2;
        const inX =
          Math.abs(cx - (l.xBox.x + X_SIZE / 2)) < X_SIZE &&
          Math.abs(cy - (l.xBox.y + X_SIZE / 2)) < X_SIZE;
        if (inX) return l.done();
        Animated.spring(pos, {
          toValue: l.home,
          useNativeDriver: false,
        }).start();
      },
      onPanResponderTerminate: () => {
        live.current.halt();
        pos.setValue(live.current.home);
      },
    })
  ).current;

  return { pos, panHandlers: pan.panHandlers, pouring, done, halt };
}
