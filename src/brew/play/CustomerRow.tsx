// Hàng khách trên cùng màn chơi: mỗi khách một ô gọi món (OrderWindowArt) + hình khách + bong bóng thoại
// + thanh kiên nhẫn. Chạm khách đang chờ gọi → nhận đơn (tem in ra); chạm khách đang đợi → giao ly đang chọn.
import { memo } from "react";
import { View } from "react-native";
import { useTheme } from "../../theme/ThemeContext";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { CustomerSprite } from "../characters/CustomerSprite";
import { OrderWindowArt, windowInner } from "../characters/OrderWindowArt";
import { ROSTER } from "../characters/roster";
import type { Customer, GameAction, GameState } from "../engine/types";
import { placeBubbles, type Bubbles } from "./feed";

const BAR_H = 6;
const BAND_H = 52; // nhiều ô: dải riêng cho bong bóng phía trên để không che mặt khách

/** Kích thước một ô theo bề ngang hàng và số khách tối đa của độ khó; h gồm cả dải bong bóng. */
export function customerSlot(width: number, slots: number) {
  const w = Math.floor(Math.min(130, (width - 8) / Math.max(1, slots)));
  const band = slots > 1 ? BAND_H : 0;
  return { w, band, h: band + Math.round(w * 0.9) + BAR_H + 6 };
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
  const slots = state.config.maxCustomers;
  const { w, band, h } = customerSlot(width, slots);
  const rowW = w * slots;
  const bubbleW = Math.min(width - 8, Math.max(w * 1.6, 170));
  const shown = state.customers.slice(0, slots);
  // Tọa độ trong hàng (hàng canh giữa trong bề ngang màn): bong bóng được tràn ra hai bên hàng.
  const placed = placeBubbles(
    shown.flatMap((x, i) =>
      bubbles[x.id]
        ? [{ id: x.id, center: i * w + w / 2, until: bubbles[x.id].until }]
        : []
    ),
    bubbleW,
    (rowW - width) / 2 + 4,
    (rowW + width) / 2 - 4
  );
  return (
    <View style={{ width, height: h, alignItems: "center", zIndex: 2 }}>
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
              dispatch={dispatch}
            />
          ) : (
            <OrderWindowArt key={`empty${i}`} width={w} />
          );
        })}
        {shown.map((x, i) => {
          const center = i * w + w / 2;
          const p = placed.find((b) => b.id === x.id);
          if (p)
            return (
              <SpeechBubble
                key={`b${x.id}`}
                text={bubbles[x.id].text}
                left={p.left}
                top={2}
                width={bubbleW}
                tail={center - p.left}
              />
            );
          // Khách chưa gọi món mà không nói gì: nhắc chạm vào khách để nhận đơn (khách không tự gọi).
          if (x.state !== "ordering") return null;
          const askW = Math.max(w - 6, 64);
          return (
            <SpeechBubble
              key={`b${x.id}`}
              text="Chạm để nhận đơn"
              left={center - askW / 2}
              top={band + 4}
              width={askW}
              tail={askW / 2}
            />
          );
        })}
      </View>
    </View>
  );
});

function Slot({
  x,
  w,
  now,
  cupId,
  dispatch,
}: {
  x: Customer;
  w: number;
  now: number;
  cupId?: string; // ly đang chọn
  dispatch: (a: GameAction) => void;
}) {
  const { palette } = useTheme();
  const name = ROSTER.find((c) => c.id === x.characterId)?.name ?? "Khách";
  const done = x.state === "served" || x.state === "left";
  const left = Math.max(0, 1 - (now - x.arrivedAt) / x.patienceMs);
  const barColor =
    left > 0.4 ? palette.green : left > 0.2 ? palette.amber : palette.red;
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
      <OrderWindowArt width={w}>
        <CustomerSprite
          characterId={x.characterId}
          mood={x.mood}
          size={windowInner(w).width}
        />
      </OrderWindowArt>
      <View
        style={{
          height: BAR_H,
          marginTop: 3,
          marginHorizontal: w * 0.1,
          borderRadius: 3,
          backgroundColor: palette.line,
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
  left,
  top,
  width,
  tail,
}: {
  text: string;
  left: number;
  top: number;
  width: number;
  tail: number; // vị trí đuôi bong bóng tính từ mép trái bong bóng
}) {
  const { palette } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left,
        top,
        width,
        alignItems: "flex-start",
      }}
    >
      <View
        style={{
          alignSelf: "stretch",
          backgroundColor: palette.surface,
          borderColor: palette.ink,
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
            color: palette.ink,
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
          backgroundColor: palette.surface,
          borderColor: palette.ink,
          borderRightWidth: 1.5,
          borderBottomWidth: 1.5,
          transform: [{ rotate: "45deg" }, { translateY: -6 }],
        }}
      />
    </View>
  );
}
