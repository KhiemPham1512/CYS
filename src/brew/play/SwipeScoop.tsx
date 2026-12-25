import { useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  PanResponder,
  StyleSheet,
  View,
} from "react-native";
import { INGREDIENTS } from "../../recipes/ingredients";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import { CupArt } from "../art";
import { INGREDIENT_COLOR } from "../art/palette";
import type { Cup } from "../engine/types";
import { DropX } from "./DropX";
import { GAME, GAME_FONT } from "./gameTheme";
import { X_SIZE } from "./useDragPour";
import { swipeScoops, type SwipeItem } from "./zoom";

const BALL = 72;
const GRAB_PAD = 28;
const CUP_PAD = 30;

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
type Touch = { mode: "swipe" | "carry"; from: Point; start: Point };

const inside = (p: Point, b: Box, pad = 0) =>
  p.x > b.x - pad &&
  p.x < b.x + b.w + pad &&
  p.y > b.y - pad &&
  p.y < b.y + b.h + pad;

export function SwipeScoop({
  cup,
  item,
  count,
  unit,
  width: W,
  height: H,
  onScoop,
  onDone,
}: {
  cup: Cup;
  item: SwipeItem;
  count: string;
  unit: string;
  width: number;
  height: number;
  onScoop: (scoops: number) => void;
  onDone: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const tubH = Math.min(H * 0.3, 240);
  const tubW = Math.min(W - 48, 340);
  const tub: Box = {
    x: (W - tubW) / 2,
    y: H - X_SIZE - 48 - tubH,
    w: tubW,
    h: tubH,
  };
  const cupTop = 124;
  const cupW = Math.min((tub.y - 16 - cupTop) / 1.5, W * 0.45, 200);
  const cupBox: Box = {
    x: (W - cupW) / 2,
    y: tub.y - 16 - cupW * 1.5,
    w: cupW,
    h: cupW * 1.5,
  };

  const intro = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [intro, reduceMotion]);

  const [scoops, setScoops] = useState<0 | 0.5 | 1>(0);
  const pos = useRef(new Animated.ValueXY()).current;
  const at = useRef<Point>({ x: 0, y: 0 });
  const touch = useRef<Touch | null>(null);
  const held = useRef<0 | 0.5 | 1>(0);

  const hold = (n: 0 | 0.5 | 1) => {
    if (held.current === n) return;
    held.current = n;
    setScoops(n);
  };
  const moveBall = (p: Point) => {
    at.current = p;
    pos.setValue({ x: p.x - BALL / 2, y: p.y - BALL / 2 });
  };

  const grant = (p: Point) => {
    if (
      held.current > 0 &&
      Math.hypot(p.x - at.current.x, p.y - at.current.y) < BALL / 2 + GRAB_PAD
    ) {
      touch.current = { mode: "carry", from: p, start: at.current };
      return;
    }
    if (!inside(p, tub)) return;
    hold(0);
    moveBall(p);
    touch.current = { mode: "swipe", from: p, start: p };
  };
  const move = (dx: number, dy: number) => {
    const t = touch.current;
    if (!t) return;
    const p = { x: t.start.x + dx, y: t.start.y + dy };
    if (t.mode === "swipe" && inside(p, tub)) {
      const n = swipeScoops(
        item,
        (p.x - t.from.x) / tub.w,
        (p.y - t.from.y) / tub.w
      );
      if (n > held.current) hold(n);
    }
    moveBall(p);
  };
  const release = () => {
    const t = touch.current;
    touch.current = null;
    if (!t || held.current === 0) return;
    if (inside(at.current, cupBox, CUP_PAD)) {
      const n = held.current;
      hold(0);
      onScoop(n);
    } else if (t.mode === "carry" && inside(at.current, tub)) hold(0);
    else
      moveBall({
        x: Math.max(BALL / 2, Math.min(W - BALL / 2, at.current.x)),
        y: Math.max(BALL / 2, Math.min(H - BALL / 2, at.current.y)),
      });
  };

  const live = useRef({ grant, move, release, onDone });
  live.current = { grant, move, release, onDone };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) =>
        live.current.grant({
          x: e.nativeEvent.locationX,
          y: e.nativeEvent.locationY,
        }),
      onPanResponderMove: (_, g) => live.current.move(g.dx, g.dy),
      onPanResponderRelease: () => live.current.release(),
      onPanResponderTerminate: () => live.current.release(),
    })
  ).current;
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      live.current.onDone();
      return true;
    });
    return () => sub.remove();
  }, []);

  const { name } = INGREDIENTS[item];
  const color = INGREDIENT_COLOR[item];
  const halves = item === "khoai_mon";
  const actions = [
    { name: "one", label: `Múc 1 ${unit} vào ly` },
    ...(halves ? [{ name: "half", label: `Múc nửa ${unit} vào ly` }] : []),
  ];
  return (
    <Animated.View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, s.root, { opacity: intro }]}
    >
      <Text accessibilityRole="header" style={s.title}>
        {name}
      </Text>
      <Text style={s.hint} maxFontSizeMultiplier={1.2}>
        {halves
          ? `Quẹt ngang: dài là 1 ${unit}, ngắn là ½ ${unit}, rồi kéo vào ly`
          : `Quẹt một đường là 1 ${unit}, rồi kéo vào ly`}
      </Text>
      <View
        pointerEvents="none"
        style={[
          s.cup,
          {
            left: cupBox.x,
            top: cupBox.y,
            width: cupBox.w,
            height: cupBox.h,
            borderColor: scoops ? GAME.mango : "transparent",
          },
        ]}
      >
        <CupArt cup={cup} width={cupW - 6} />
      </View>
      <Text
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={1.2}
        style={[s.count, { left: cupBox.x + cupBox.w + 8, top: cupBox.y + 8 }]}
      >
        {count}
      </Text>
      <View
        pointerEvents="none"
        style={[
          s.tub,
          {
            left: tub.x,
            top: tub.y,
            width: tub.w,
            height: tub.h,
            backgroundColor: color,
          },
        ]}
      >
        {[0.24, 0.5, 0.76].map((f) => (
          <View key={f} style={[s.groove, { top: tubH * f - 9 }]} />
        ))}
      </View>
      <View
        {...pan.panHandlers}
        accessible
        accessibilityLabel={`Hộp ${name}, đang có ${count}`}
        accessibilityActions={actions}
        onAccessibilityAction={(e) =>
          onScoop(e.nativeEvent.actionName === "half" ? 0.5 : 1)
        }
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          s.ball,
          {
            opacity: scoops ? 1 : 0,
            backgroundColor: color,
            transform: [
              ...pos.getTranslateTransform(),
              { scale: scoops === 0.5 ? 0.72 : 1 },
            ],
          },
        ]}
      >
        <Text style={s.ballText} maxFontSizeMultiplier={1}>
          {scoops === 0.5 ? "½" : "1"}
        </Text>
      </Animated.View>
      <DropX
        label="Đóng hộp, xong"
        left={W / 2 - X_SIZE / 2}
        top={H - X_SIZE - 32}
        onPress={onDone}
      />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: "rgba(43, 35, 64, 0.82)" },
  title: {
    marginTop: 20,
    paddingHorizontal: 16,
    textAlign: "center",
    fontFamily: GAME_FONT.bold,
    fontSize: 22,
    lineHeight: 30,
    color: GAME.surface,
  },
  hint: {
    paddingHorizontal: 24,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    color: GAME.surface,
  },
  cup: {
    position: "absolute",
    borderRadius: 20,
    borderWidth: 3,
    backgroundColor: "rgba(255, 247, 236, 0.92)",
  },
  count: {
    position: "absolute",
    fontFamily: GAME_FONT.bold,
    fontSize: 18,
    lineHeight: 26,
    color: GAME.surface,
  },
  tub: {
    position: "absolute",
    borderRadius: 32,
    borderWidth: 6,
    borderColor: GAME.surface,
    overflow: "hidden",
  },
  groove: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(43, 35, 64, 0.08)",
  },
  ball: {
    position: "absolute",
    left: 0,
    top: 0,
    width: BALL,
    height: BALL,
    borderRadius: BALL / 2,
    borderWidth: 3,
    borderColor: GAME.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ballText: {
    fontFamily: GAME_FONT.bold,
    fontSize: 22,
    lineHeight: 30,
    color: GAME.ink,
  },
});
