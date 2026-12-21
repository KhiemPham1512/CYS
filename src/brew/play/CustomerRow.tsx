// Hàng khách trên cùng màn chơi: khách 3D đứng sau quầy gọi món (CustomerBand3D) + nút chạm từng khách,
// bong bóng thoại, thanh kiên nhẫn. Khách chờ nhận đơn chưa in tem có chấm "!" nhấp nháy và nhún nhẹ (tắt khi giảm chuyển động).
import { memo, useEffect, useRef } from "react";
import { Animated, StyleSheet, View, type ViewStyle } from "react-native";
import { loopNativeDriver, useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { useTheme } from "../../theme/ThemeContext";
import { ROSTER } from "../characters/roster";
import type { Customer, GameAction, GameState } from "../engine/types";
import { CustomerBand3D } from "../three/customer/CustomerBand3D";
import { placeBubbles, type Bubbles } from "./feed";
import { ACTION, GAME, GAME_FONT } from "./gameTheme";
import { orderAlerts } from "./tools";

const BAR_H = 6;
const LANE_H = 56; // làn bong bóng phía trên (nhiều ô: 2 làn theo ô chẵn/lẻ) để không che mặt khách, không mất câu

const sceneH = (w: number) => Math.round(w * 0.9); // cao dải khách 3D

/** Kích thước một ô theo bề ngang hàng và số khách tối đa của độ khó; h gồm cả dải bong bóng. */
export function customerSlot(width: number, slots: number) {
  const w = Math.floor(Math.min(130, (width - 8) / Math.max(1, slots)));
  const band = LANE_H * (slots > 1 ? 2 : 1);
  return { w, band, h: band + sceneH(w) + BAR_H + 6 };
}

export const CustomerRow = memo(function CustomerRow({
  state,
  dispatch,
  bubbles,
  width,
}: {
  state: GameState;
  dispatch: (a: GameAction) => void;
  bubbles: Bubbles;
  width: number;
}) {
  const reduceMotion = useReduceMotion();
  const { palette } = useTheme();
  const alerts = orderAlerts(state);
  const slots = state.config.maxCustomers;
  const { w, band, h } = customerSlot(width, slots);
  const rowW = w * slots;
  const bubbleW = Math.min(width - 8, Math.max(w * 1.6, 200));
  const shown = state.customers.slice(0, slots);
  // Tọa độ trong hàng (hàng canh giữa trong bề ngang màn): bong bóng được tràn ra hai bên hàng.
  const placed = placeBubbles(
    shown.flatMap((x, i) =>
      bubbles[x.id] ? [{ id: x.id, center: i * w + w / 2, slot: i }] : []
    ),
    bubbleW,
    (rowW - width) / 2 + 4,
    (rowW + width) / 2 - 4,
    slots > 1 ? 2 : 1
  );
  return (
    <View
      style={{
        width,
        height: h,
        alignItems: "center",
        zIndex: 2,
        backgroundColor: GAME.bg,
      }}
    >
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, top: band }}
      >
        <CustomerBand3D
          customers={shown}
          slots={slots}
          slotW={w}
          width={width}
          height={sceneH(w)}
          alerts={alerts}
          capColor={palette.accentDeep}
          reduceMotion={reduceMotion}
        />
      </View>
      <View
        style={{
          width: rowW,
          height: h,
          paddingTop: band,
          flexDirection: "row",
        }}
      >
        {Array.from({ length: slots }, (_, i) => {
          const x = state.customers[i];
          return x ? (
            <Slot
              key={x.id}
              x={x}
              w={w}
              now={state.now}
              cupId={state.selectedCupId}
              alert={alerts.includes(x.id)}
              reduceMotion={reduceMotion}
              dispatch={dispatch}
            />
          ) : (
            <View key={`empty${i}`} style={{ width: w }} />
          );
        })}
        {/* Làn bong bóng xếp dòng chảy: câu dài ở làn trên đẩy làn dưới xuống, không đè chữ nhau. */}
        <View
          pointerEvents="none"
          style={{ position: "absolute", left: 0, top: 2 }}
        >
          {[0, 1].map((lane) => {
            let right = 0;
            return (
              <View
                key={lane}
                style={{ flexDirection: "row", alignItems: "flex-end" }}
              >
                {placed
                  .filter((b) => b.lane === lane)
                  .sort((a, b) => a.left - b.left)
                  .map((b) => {
                    const i = shown.findIndex((x) => x.id === b.id);
                    const marginLeft = b.left - right;
                    right = b.left + b.width;
                    return (
                      <SpeechBubble
                        key={`b${b.id}`}
                        text={bubbles[b.id].text}
                        style={{ marginLeft }}
                        width={b.width}
                        tail={i * w + w / 2 - b.left}
                      />
                    );
                  })}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
});

function Slot({
  x,
  w,
  now,
  cupId,
  alert,
  reduceMotion,
  dispatch,
}: {
  x: Customer;
  w: number;
  now: number;
  cupId?: string; // ly đang chọn
  alert: boolean;
  reduceMotion: boolean;
  dispatch: (a: GameAction) => void;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!alert || reduceMotion) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 450,
          useNativeDriver: loopNativeDriver,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 450,
          useNativeDriver: loopNativeDriver,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [alert, reduceMotion, pulse]);

  const name = ROSTER.find((c) => c.id === x.characterId)?.name ?? "Khách";
  const done = x.state === "served" || x.state === "left";
  const left = Math.max(0, 1 - (now - x.arrivedAt) / x.patienceMs);
  const barColor =
    left > 0.4 ? ACTION.take : left > 0.2 ? GAME.mango : ACTION.discard;
  const label =
    x.state === "ordering"
      ? `Nhận đơn của ${name}`
      : x.state === "waiting"
        ? cupId
          ? `Giao ly đang chọn cho ${name}`
          : `${name} đang đợi`
        : name;
  const onPress = () => {
    if (x.state === "ordering")
      dispatch({ type: "takeOrder", customerId: x.id });
    else if (x.state === "waiting" && cupId)
      dispatch({ type: "serve", cupId, customerId: x.id });
  };
  return (
    <Pressable
      onPress={onPress}
      disabled={done}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: w, opacity: done ? 0.55 : 1 }}
    >
      <View style={{ height: sceneH(w) }} />
      {alert ? (
        <Animated.View
          pointerEvents="none"
          style={[
            s.alertBadge,
            { top: 2, right: 2 },
            !reduceMotion && {
              opacity: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0.35],
              }),
              transform: [
                {
                  scale: pulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.12],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={s.alertText}>!</Text>
        </Animated.View>
      ) : null}
      <View
        style={{
          height: BAR_H,
          marginTop: 3,
          marginHorizontal: w * 0.1,
          borderRadius: 3,
          backgroundColor: GAME.line,
          overflow: "hidden",
        }}
      >
        {!done && (
          <View
            style={{
              width: `${left * 100}%`,
              height: BAR_H,
              backgroundColor: barColor,
            }}
          />
        )}
      </View>
    </Pressable>
  );
}

function SpeechBubble({
  text,
  style,
  width,
  tail,
}: {
  text: string;
  style: ViewStyle;
  width: number;
  tail: number; // vị trí đuôi bong bóng tính từ mép trái bong bóng
}) {
  return (
    <View
      pointerEvents="none"
      style={[style, { width, alignItems: "flex-start" }]}
    >
      <View
        style={{
          alignSelf: "stretch",
          backgroundColor: GAME.surface,
          borderColor: GAME.ink,
          borderWidth: 1.5,
          borderRadius: 12,
          paddingHorizontal: 8,
          paddingVertical: 4,
        }}
      >
        <Text
          maxFontSizeMultiplier={1.2}
          style={{
            fontSize: 12,
            lineHeight: 15,
            color: GAME.ink,
            textAlign: "center",
          }}
        >
          {text}
        </Text>
      </View>
      <View
        style={{
          marginLeft: Math.max(8, Math.min(tail - 5, width - 18)),
          marginTop: -1,
          width: 10,
          height: 10,
          backgroundColor: GAME.surface,
          borderColor: GAME.ink,
          borderRightWidth: 1.5,
          borderBottomWidth: 1.5,
          transform: [{ rotate: "45deg" }, { translateY: -6 }],
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  alertBadge: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ACTION.discard,
    borderWidth: 2,
    borderColor: GAME.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  alertText: {
    fontFamily: GAME_FONT.bold,
    fontSize: 15,
    lineHeight: 18,
    color: "#FFFFFF",
    textAlign: "center",
  },
});
