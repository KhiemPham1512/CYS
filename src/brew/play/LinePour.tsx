// Màn rót trà theo Vạch ly (đơn đá nhiều / bình thường), phủ cả màn chơi, đồng hồ ca dừng: ly đã có đá ở giữa,
// ca coi như đầy trà (ca và ly vẽ 2D để đọc được vạch). Kéo ca tới ly thì trà chảy, nhấc ra thì ngừng; kéo ca vào dấu X (hoặc chạm X) là xong.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  PanResponder,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Line } from "react-native-svg";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Amount } from "../../recipes/types";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { CupArt } from "../art";
import { INGREDIENT_COLOR } from "../art/palette";
import { CUP_FULL_MARK, type Cup } from "../engine/types";
import { ACTION, GAME, GAME_FONT } from "./gameTheme";
import { Jug, JUG_H, JUG_W } from "./Jug";
import { lineStart } from "./pour";

// shortcut: rót bằng cử chỉ kéo nên TalkBack chỉ bấm được dấu X, thêm nút rót khi có người cần.
const TICK_MS = 50;
const X_SIZE = 72;

export function LinePour({
  cup,
  item,
  target,
  lineTarget,
  rate,
  showNumber,
  width: W,
  height: H,
  onDone,
}: {
  cup: Cup;
  item: IngredientId;
  target?: Amount; // lượng của bước (để tính mực nước ban đầu)
  lineTarget?: number; // vạch đích hiện cho người chơi; Khó không có
  rate: number;
  showNumber: boolean;
  width: number;
  height: number;
  onDone: (amount?: Amount) => void; // không có lượng = chưa rót gì
}) {
  const reduceMotion = useReduceMotion();
  const full = CUP_FULL_MARK[cup.size];
  const start = useMemo(() => lineStart(cup, target), [cup, target]);
  const [level, setLevel] = useState(start);
  const levelRef = useRef(start);
  const [pouring, setPouring] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  // Ly CupArt trong khung 100×150, chừa chỗ cho tên trà ở trên và dấu X ở dưới.
  const cupW = Math.min(W * 0.52, (H - 260) / 1.5, 240);
  const cupH = cupW * 1.5;
  const cupX = W - cupW - 24;
  const cupY = Math.max(110, (H - X_SIZE - 40 - cupH) / 2 + 30);
  const home = { x: 16, y: Math.max(96, cupY - 30) };
  const xBox = { x: W / 2 - X_SIZE / 2, y: H - X_SIZE - 40 };

  const pos = useRef(new Animated.ValueXY(home)).current;
  const intro = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [intro, reduceMotion]);

  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
    setPouring(false);
  };
  useEffect(() => () => clearInterval(timer.current), []);
  const pour = () => {
    if (timer.current !== undefined) return;
    setPouring(true);
    let last = Date.now();
    timer.current = setInterval(() => {
      const now = Date.now();
      levelRef.current = Math.min(
        full,
        levelRef.current + ((now - last) / 1000) * rate
      );
      last = now;
      setLevel(levelRef.current);
    }, TICK_MS);
  };

  const finish = () => {
    stop();
    const q = Math.round(levelRef.current / 10) * 10;
    if (levelRef.current <= start) onDone();
    else onDone(q >= full ? { full: true } : { mark: q });
  };

  // PanResponder tạo một lần nên đọc hàm mới nhất qua ref.
  const live = useRef({ pour, stop, finish, home, cupX, cupY, xBox });
  live.current = { pour, stop, finish, home, cupX, cupY, xBox };
  // Quay lại (Android) cũng là đặt ca xuống: trà đã rót thì không lấy lại được.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      live.current.finish();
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
        // Ca rót khi thân ca sát mép trái ly và còn ở nửa trên ly (kéo xuống dấu X thì ngừng).
        const near =
          x + JUG_W > l.cupX - 12 &&
          x < l.cupX + cupW * 0.7 &&
          y + JUG_H / 2 < l.cupY + cupH * 0.75;
        if (near) l.pour();
        else l.stop();
      },
      onPanResponderRelease: (_, g) => {
        const l = live.current;
        l.stop();
        const cx = l.home.x + g.dx + JUG_W / 2;
        const cy = l.home.y + g.dy + JUG_H / 2;
        const inX =
          Math.abs(cx - (l.xBox.x + X_SIZE / 2)) < X_SIZE &&
          Math.abs(cy - (l.xBox.y + X_SIZE / 2)) < X_SIZE;
        if (inX) return l.finish();
        Animated.spring(pos, {
          toValue: l.home,
          useNativeDriver: false,
        }).start();
      },
      onPanResponderTerminate: () => {
        live.current.stop();
        pos.setValue(live.current.home);
      },
    })
  ).current;

  const shownCup = useMemo<Cup>(
    () =>
      level <= start
        ? cup
        : {
            ...cup,
            done: [
              ...cup.done,
              {
                kind: "pour",
                item,
                amount: { mark: level },
                into: "cup",
                at: 0,
              },
            ],
          },
    [cup, item, level, start]
  );
  const number = Math.round(level / 10) * 10;

  return (
    <Animated.View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, s.root, { opacity: intro }]}
    >
      <Text accessibilityRole="header" style={s.title}>
        {INGREDIENTS[item].name}
      </Text>
      <Text style={s.hint} maxFontSizeMultiplier={1.3}>
        Kéo ca tới ly để rót, xong thì kéo ca vào dấu X
      </Text>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: cupX,
          top: cupY,
          width: cupW,
          height: cupH,
          borderRadius: 20,
          backgroundColor: "rgba(255, 247, 236, 0.92)",
          transform: [
            {
              scale: intro.interpolate({
                inputRange: [0, 1],
                outputRange: [0.7, 1],
              }),
            },
          ],
        }}
      >
        <CupArt cup={shownCup} width={cupW} targetMark={lineTarget} />
      </Animated.View>
      {showNumber && (
        <Text style={[s.number, { left: cupX, top: cupY - 34, width: cupW }]}>
          {lineTarget === undefined ? number : `${number} / ${lineTarget}`}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đặt ca xuống, xong"
        onPress={finish}
        style={[s.x, { left: xBox.x, top: xBox.y }]}
      >
        <Svg width={32} height={32} viewBox="0 0 24 24">
          {[
            [5, 19],
            [19, 5],
          ].map(([a, b]) => (
            <Line
              key={a}
              x1={a}
              y1={5}
              x2={b}
              y2={19}
              stroke={GAME.surface}
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          ))}
        </Svg>
      </Pressable>
      <Animated.View
        {...pan.panHandlers}
        accessible
        accessibilityLabel={`Ca ${INGREDIENTS[item].name}`}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transform: [
            ...pos.getTranslateTransform(),
            { rotate: pouring ? "38deg" : "0deg" },
          ],
        }}
      >
        <Jug ml={520} max={600} color={INGREDIENT_COLOR[item]} handleLeft />
      </Animated.View>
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
  number: {
    position: "absolute",
    textAlign: "center",
    fontFamily: GAME_FONT.bold,
    fontSize: 20,
    lineHeight: 28,
    color: GAME.surface,
  },
  x: {
    position: "absolute",
    width: X_SIZE,
    height: X_SIZE,
    borderRadius: X_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACTION.discard,
    borderWidth: 3,
    borderColor: GAME.surface,
  },
});
