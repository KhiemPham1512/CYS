import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { INGREDIENT_COLOR } from "../art/palette";
import { DropX } from "./DropX";
import { GAME, GAME_FONT } from "./gameTheme";
import { MeasureCup } from "./MeasureCup";
import { measuredAmount, type CupCc, type MeasureUnit } from "./measure";
import { useDragPour, X_SIZE } from "./useDragPour";
import { RiseText, useRise } from "./useRise";

const BOTTLE_W = 66;
const BOTTLE_H = 170;

// shortcut: rót bằng cử chỉ kéo nên TalkBack chỉ bấm được Đổ đi và dấu X, thêm nút rót khi có người cần.
export function MeasurePour({
  item,
  size,
  unit,
  target,
  rate,
  showNumber,
  width: W,
  height: H,
  onDone,
}: {
  item: IngredientId;
  size: CupCc;
  unit: MeasureUnit;
  target?: number;
  rate: number;
  showNumber: boolean;
  width: number;
  height: number;
  onDone: (n: number) => void;
}) {
  const reduceMotion = useReduceMotion();
  const rise = useRise(rate, size);

  const cupH = Math.max(150, Math.min(H - 300, W * 0.82, 320));
  const cupW = Math.min(W * 0.4, cupH * 0.66, 190);
  const cupX = W - cupW - 36;
  const cupY = Math.max(120, (H - X_SIZE - 110 - cupH) / 2 + 40);
  const home = { x: 20, y: cupY + cupH - BOTTLE_H };
  const xBox = { x: W / 2 - X_SIZE / 2, y: H - X_SIZE - 32 };

  const intro = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [intro, reduceMotion]);

  const [round, setRound] = useState(0);
  const { pos, panHandlers, pouring, done, halt } = useDragPour({
    home,
    size: { w: BOTTLE_W, h: BOTTLE_H },
    xBox,
    isNear: (x, y) =>
      x + BOTTLE_W > cupX - 28 &&
      x < cupX + cupW * 0.7 &&
      y < cupY + cupH * 0.5,
    start: rise.start,
    stop: rise.stop,
    finish: () => onDone(measuredAmount(rise.now(), size)),
  });
  const dump = () => {
    halt();
    rise.set(0);
    setRound((n) => n + 1);
  };

  const name = INGREDIENTS[item].name;
  return (
    <Animated.View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, s.root, { opacity: intro }]}
    >
      <Text accessibilityRole="header" style={s.title}>
        {name}
      </Text>
      <Text style={s.hint} maxFontSizeMultiplier={1.3}>
        Cúp {size} {unit}. Kéo chai lại gần cúp để rót, xong kéo chai vào dấu X
      </Text>
      {showNumber && (
        <RiseText
          key={round}
          rise={rise}
          target={target}
          step={size === 500 ? 5 : 1}
          style={[s.number, { left: cupX, top: cupY - 34, width: cupW }]}
        />
      )}
      <View style={{ position: "absolute", left: cupX, top: cupY }}>
        <MeasureCup
          size={size}
          level={rise.value}
          color={INGREDIENT_COLOR[item]}
          target={target}
          width={cupW}
          height={cupH}
          marks
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đổ đi, đong lại"
        onPress={dump}
        style={[s.dump, { left: cupX, top: cupY + cupH + 12, width: cupW }]}
      >
        <Text style={s.dumpText} maxFontSizeMultiplier={1.3}>
          Đổ đi
        </Text>
      </Pressable>
      <DropX
        label="Bỏ chai xuống, xong"
        left={xBox.x}
        top={xBox.y}
        onPress={done}
      />
      <Animated.View
        {...panHandlers}
        accessible
        accessibilityLabel={`Chai ${name}`}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: BOTTLE_W,
          height: BOTTLE_H,
          alignItems: "center",
          transform: [
            ...pos.getTranslateTransform(),
            { rotate: pouring ? "62deg" : "0deg" },
          ],
        }}
      >
        <View style={s.cap} />
        <View style={s.neck} />
        <View style={[s.bottle, { backgroundColor: INGREDIENT_COLOR[item] }]} />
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
  dump: {
    position: "absolute",
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: GAME.surface,
  },
  dumpText: {
    fontFamily: GAME_FONT.bold,
    fontSize: 16,
    lineHeight: 22,
    color: GAME.ink,
  },
  cap: {
    width: 22,
    height: 18,
    borderRadius: 4,
    backgroundColor: GAME.surface,
  },
  neck: { width: 28, height: 26, backgroundColor: "rgba(255,255,255,0.75)" },
  bottle: {
    width: BOTTLE_W,
    height: BOTTLE_H - 44,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: GAME.surface,
  },
});
