import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Animated, View, type GestureResponderEvent } from "react-native";
import { INGREDIENTS } from "../../recipes/ingredients";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { INGREDIENT_COLOR } from "../art/palette";
import { GAME, GAME_FONT } from "./gameTheme";
import type { HandHandle } from "./HandPitcher";
import { MeasureCup } from "./MeasureCup";
import { MEASURE_CUPS, type CupCc, type MeasuredCup } from "./measure";

export type FilledCups = Partial<Record<CupCc, MeasuredCup>>;

const RACK_W = 68;
const CLOSE_H = 48;
const SLOT_W = 52;
const ART: Record<CupCc, { w: number; h: number }> = {
  50: { w: 22, h: 26 },
  100: { w: 26, h: 32 },
  500: { w: 32, h: 40 },
};
const DRAG_SCALE = 2;
const FINGER_GAP = 22;

const label = {
  fontFamily: GAME_FONT.bold,
  fontSize: 12,
  lineHeight: 16,
  color: GAME.ink,
} as const;

export function CupRack({
  required,
  filled,
  sceneHeight,
  onPick,
  onClose,
}: {
  required?: CupCc;
  filled: FilledCups;
  sceneHeight: number;
  onPick: (size: CupCc) => void;
  onClose: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const slide = useRef(new Animated.Value(reduceMotion ? 0 : RACK_W)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: 0,
      duration: reduceMotion ? 0 : 200,
      useNativeDriver: true,
    }).start();
  }, [slide, reduceMotion]);
  const slot = Math.max(
    48,
    Math.min(64, (sceneHeight - 8 - CLOSE_H) / MEASURE_CUPS.length)
  );

  return (
    <Animated.View
      style={{
        position: "absolute",
        right: 0,
        top: Math.max(
          0,
          (sceneHeight - slot * MEASURE_CUPS.length - CLOSE_H) / 2
        ),
        width: RACK_W,
        borderTopLeftRadius: 14,
        borderBottomLeftRadius: 14,
        backgroundColor: GAME.surface,
        borderWidth: 1,
        borderColor: GAME.line,
        transform: [{ translateX: slide }],
      }}
    >
      {MEASURE_CUPS.map((size) => {
        const off =
          filled[size] !== undefined ||
          (required !== undefined && required !== size);
        return (
          <Pressable
            key={size}
            accessibilityRole="button"
            accessibilityLabel={`Cúp ${size}`}
            accessibilityState={{ disabled: off }}
            disabled={off}
            onPress={() => onPick(size)}
            style={{
              height: slot,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              opacity: off ? 0.3 : 1,
            }}
          >
            <MeasureCup
              size={size}
              level={0}
              color={GAME.surface}
              width={ART[size].w}
              height={ART[size].h}
            />
            <Text maxFontSizeMultiplier={1} style={label}>
              {size}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bỏ xuống"
        onPress={onClose}
        style={{
          height: CLOSE_H,
          alignItems: "center",
          justifyContent: "center",
          borderTopWidth: 1,
          borderColor: GAME.line,
        }}
      >
        <Text maxFontSizeMultiplier={1} style={[label, { fontSize: 18 }]}>
          ✕
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const slotStyle = {
  width: SLOT_W,
  minHeight: 56,
  alignItems: "center",
  justifyContent: "flex-end",
  borderRadius: 12,
  backgroundColor: "rgba(255, 247, 236, 0.92)",
  borderWidth: 1,
  borderColor: GAME.line,
} as const;

export function CupDock({
  filled,
  hidden,
  grab,
  holding,
  showNumber,
  onPutBack,
}: {
  filled: FilledCups;
  hidden?: CupCc;
  grab: (size: CupCc) => {
    onGrant: (e: GestureResponderEvent) => void;
    onMove: (e: GestureResponderEvent) => void;
    onRelease: (e: GestureResponderEvent) => void;
    onTerminate: () => void;
  };
  holding?: CupCc;
  showNumber: boolean;
  onPutBack: () => void;
}) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        right: 4,
        top: 4,
        gap: 4,
      }}
    >
      {holding !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Đang cầm cúp ${holding}, chạm để bỏ xuống`}
          onPress={onPutBack}
          style={[slotStyle, { borderWidth: 2.5, borderColor: GAME.mint }]}
        >
          <MeasureCup
            size={holding}
            level={0}
            color={GAME.surface}
            width={ART[holding].w}
            height={ART[holding].h}
          />
          <Text maxFontSizeMultiplier={1} style={label}>
            {holding} ✕
          </Text>
        </Pressable>
      )}
      {MEASURE_CUPS.map((size) => {
        const cup = filled[size];
        if (!cup) return null;
        const g = grab(size);
        const amount = `${cup.amount.n} ${cup.amount.unit}`;
        return (
          <View
            key={size}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Cúp ${size}: ${showNumber ? `${amount} ` : ""}${INGREDIENTS[cup.item].name}`}
            pointerEvents="box-only"
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={g.onGrant}
            onResponderMove={g.onMove}
            onResponderRelease={g.onRelease}
            onResponderTerminate={g.onTerminate}
            style={[slotStyle, { opacity: hidden === size ? 0.3 : 1 }]}
          >
            <MeasureCup
              size={size}
              level={cup.amount.n}
              color={INGREDIENT_COLOR[cup.item]}
              width={ART[size].w}
              height={ART[size].h}
            />
            {showNumber && (
              <Text maxFontSizeMultiplier={1} style={label}>
                {amount}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

export const DragCup = forwardRef<
  HandHandle,
  { size: CupCc; cup: MeasuredCup }
>(function DragCup({ size, cup }, ref) {
  const pos = useRef(new Animated.ValueXY({ x: -999, y: -999 })).current;
  const w = ART[size].w * DRAG_SCALE;
  const h = ART[size].h * DRAG_SCALE;
  useImperativeHandle(ref, () => ({
    ml: () => cup.amount.n,
    fill: () => {},
    stop: () => {},
    empty: () => {},
    dock: () => {},
    move: (x, y) =>
      pos.setValue({ x: x - w - FINGER_GAP, y: Math.max(0, y - h / 2) }),
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: pos.getTranslateTransform(),
      }}
    >
      <MeasureCup
        size={size}
        level={cup.amount.n}
        color={INGREDIENT_COLOR[cup.item]}
        width={w}
        height={h}
      />
    </Animated.View>
  );
});
