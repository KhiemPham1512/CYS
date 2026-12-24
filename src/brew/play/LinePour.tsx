// Màn rót trà theo Vạch ly (đơn đá nhiều / bình thường), phủ cả màn chơi, đồng hồ ca dừng: ly đã có đá ở giữa,
// ca coi như đầy trà (ca và ly vẽ 2D để đọc được vạch). Kéo ca tới ly thì trà chảy, nhấc ra thì ngừng; kéo ca vào dấu X (hoặc chạm X) là xong.
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Amount } from "../../recipes/types";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import { INGREDIENT_COLOR } from "../art/palette";
import { CUP_FULL_MARK, type Cup } from "../engine/types";
import { DropX } from "./DropX";
import { GAME, GAME_FONT } from "./gameTheme";
import { Jug, JUG_H, JUG_W } from "./Jug";
import { lineStart } from "./pour";
import { RiseText, useRise } from "./useRise";
import { RisingCup } from "./RisingCup";
import { useDragPour, X_SIZE } from "./useDragPour";

// shortcut: rót bằng cử chỉ kéo nên TalkBack chỉ bấm được dấu X, thêm nút rót khi có người cần.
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
  const rise = useRise(rate, full, start);

  // Ly CupArt trong khung 100×150, chừa chỗ cho tên trà ở trên và dấu X ở dưới.
  const cupW = Math.min(W * 0.52, (H - 260) / 1.5, 240);
  const cupH = cupW * 1.5;
  const cupX = W - cupW - 24;
  const cupY = Math.max(110, (H - X_SIZE - 40 - cupH) / 2 + 30);
  const home = { x: 16, y: Math.max(96, cupY - 30) };
  const xBox = { x: W / 2 - X_SIZE / 2, y: H - X_SIZE - 40 };

  const intro = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [intro, reduceMotion]);

  const { pos, panHandlers, pouring, done } = useDragPour({
    home,
    size: { w: JUG_W, h: JUG_H },
    xBox,
    isNear: (x, y) =>
      x + JUG_W > cupX - 12 &&
      x < cupX + cupW * 0.7 &&
      y + JUG_H / 2 < cupY + cupH * 0.75,
    start: rise.start,
    stop: rise.stop,
    finish: () => {
      const level = rise.now();
      const q = Math.round(level / 10) * 10;
      if (level <= start) onDone();
      else onDone(q >= full ? { full: true } : { mark: q });
    },
  });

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
        <RisingCup
          cup={cup}
          step={{ kind: "pour", item }}
          value={rise.value}
          width={cupW}
          targetMark={lineTarget}
        />
      </Animated.View>
      {showNumber && (
        <RiseText
          rise={rise}
          target={lineTarget}
          style={[s.number, { left: cupX, top: cupY - 34, width: cupW }]}
        />
      )}
      <DropX
        label="Đặt ca xuống, xong"
        left={xBox.x}
        top={xBox.y}
        onPress={done}
      />
      <Animated.View
        {...panHandlers}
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
});
