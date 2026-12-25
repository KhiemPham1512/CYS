import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { INGREDIENTS } from "../../recipes/ingredients";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import { CupArt, CupBand, cupArtY } from "../art";
import { cupLayers } from "../art/cupLayers";
import { INGREDIENT_COLOR } from "../art/palette";
import type { Cup } from "../engine/types";
import { DropX } from "./DropX";
import { GAME, GAME_FONT } from "./gameTheme";
import { useDragPour, X_SIZE } from "./useDragPour";
import { RiseText, useRise } from "./useRise";
import { CHEESE_MAX } from "./zoom";

const JUG = { w: 72, h: 140 };
const RIM = 0.32;
const ROOM = 0.42;
const MARK_H = 16;
const MARKS = [20, 40, 60, 80, 100];

// shortcut: rót bằng cử chỉ kéo nên TalkBack chỉ bấm được dấu X, thêm nút rót khi có người cần.
export function CheesePour({
  cup,
  from,
  target,
  rate,
  showNumber,
  width: W,
  height: H,
  onDone,
}: {
  cup: Cup;
  from: number;
  target?: number;
  rate: number;
  showNumber: boolean;
  width: number;
  height: number;
  onDone: (level: number) => void;
}) {
  const reduceMotion = useReduceMotion();
  const rise = useRise(rate, CHEESE_MAX, from);

  const cupW = Math.min(W * 0.52, (H - 260) / 1.5, 240);
  const cupH = cupW * 1.5;
  const cupX = W - cupW - 24;
  const cupY = Math.max(124, (H - X_SIZE - 40 - cupH) / 2 + 30);
  const home = { x: 20, y: cupY + 20 };
  const xBox = { x: W / 2 - X_SIZE / 2, y: H - X_SIZE - 32 };

  const { below, base } = useMemo(() => {
    const plain: Cup =
      cup.part?.item === "kem_cheese" ? { ...cup, part: undefined } : cup;
    const { fullMl, liquids, iceMl } = cupLayers(plain);
    const filled = Math.max(
      iceMl,
      liquids.reduce((sum, l) => sum + l.ml, 0)
    );
    return {
      below: plain,
      base: Math.max(cupArtY(filled, fullMl, cupW), (RIM + ROOM) * cupW),
    };
  }, [cup, cupW]);
  const top = base - ROOM * cupW;
  const gramY = (g: number) => base - (g / CHEESE_MAX) * (base - top);
  const slide = (sign: 1 | -1) =>
    rise.value.interpolate({
      inputRange: [0, CHEESE_MAX],
      outputRange: [sign * base, sign * top],
    });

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
    size: JUG,
    xBox,
    isNear: (x, y) =>
      x + JUG.w > cupX - 12 &&
      x < cupX + cupW * 0.7 &&
      y + JUG.h / 2 < cupY + cupH * 0.6,
    start: rise.start,
    stop: rise.stop,
    finish: () => onDone(rise.now()),
  });

  const { name } = INGREDIENTS.kem_cheese;
  return (
    <Animated.View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, s.root, { opacity: intro }]}
    >
      <Text accessibilityRole="header" style={s.title}>
        {name}
      </Text>
      <Text style={s.hint} maxFontSizeMultiplier={1.3}>
        Vạch tính theo gam. Kéo bình tới ly để rót, xong kéo vào dấu X
      </Text>
      <View
        pointerEvents="none"
        style={[s.card, { left: cupX, top: cupY, width: cupW, height: cupH }]}
      >
        <CupArt cup={below} width={cupW} />
        <View style={StyleSheet.absoluteFill}>
          <CupBand width={cupW} top={top} bottom={base} color="#DCE7EF" />
        </View>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { overflow: "hidden", transform: [{ translateY: slide(1) }] },
          ]}
        >
          <Animated.View style={{ transform: [{ translateY: slide(-1) }] }}>
            <CupBand
              width={cupW}
              top={top}
              bottom={base}
              color={INGREDIENT_COLOR.kem_cheese}
            />
          </Animated.View>
        </Animated.View>
        {MARKS.map((g) => (
          <View key={g} style={[s.mark, { top: gramY(g) - MARK_H / 2 }]}>
            <View style={s.tick} />
            <Text style={s.markText} maxFontSizeMultiplier={1}>
              {g}
            </Text>
          </View>
        ))}
        {target !== undefined && (
          <View style={[s.target, { top: gramY(target) - 2 }]} />
        )}
      </View>
      {showNumber && (
        <RiseText
          rise={rise}
          target={target}
          step={1}
          style={[s.number, { left: cupX, top: cupY - 34, width: cupW }]}
        />
      )}
      <DropX
        label="Đặt bình xuống, xong"
        left={xBox.x}
        top={xBox.y}
        onPress={done}
      />
      <Animated.View
        {...panHandlers}
        accessible
        accessibilityLabel={`Bình ${name}`}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: JUG.w,
          height: JUG.h,
          transform: [
            ...pos.getTranslateTransform(),
            { rotate: pouring ? "55deg" : "0deg" },
          ],
        }}
      >
        <View style={s.jugHandle} />
        <View style={s.jugRim} />
        <View style={s.jugBody} />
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
  card: {
    position: "absolute",
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "rgba(255, 247, 236, 0.92)",
  },
  mark: {
    position: "absolute",
    left: "14%",
    height: MARK_H,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tick: { width: 14, height: 2, backgroundColor: GAME.ink },
  markText: {
    paddingHorizontal: 3,
    borderRadius: 4,
    fontFamily: GAME_FONT.semi,
    fontSize: 12,
    lineHeight: 15,
    color: GAME.ink,
    backgroundColor: "rgba(255,255,255,0.8)",
  },
  target: {
    position: "absolute",
    left: "10%",
    right: "10%",
    height: 4,
    backgroundColor: GAME.mint,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: GAME.ink,
  },
  jugHandle: {
    position: "absolute",
    left: 0,
    top: 36,
    width: 24,
    height: 60,
    borderWidth: 6,
    borderColor: "#B8C2CC",
    borderRadius: 12,
  },
  jugRim: {
    marginLeft: 12,
    height: 12,
    borderRadius: 4,
    borderWidth: 2.5,
    borderColor: GAME.ink,
    backgroundColor: "#E8EEF2",
  },
  jugBody: {
    flex: 1,
    marginLeft: 16,
    marginRight: 4,
    borderWidth: 2.5,
    borderTopWidth: 0,
    borderColor: GAME.ink,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: "#CFD6DE",
  },
});
