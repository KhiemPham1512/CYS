// Khay dưới màn chơi: dải tem chờ (in ra khi nhận đơn), chồng ly M/L, máy in tem, các ly đang làm, Đổ bỏ.
// Chạm tem để chọn (một tem thì tự chọn) → chạm chồng ly đúng size để lấy ly + dán tem.
import { memo, useState } from "react";
import { ScrollView, View } from "react-native";
import type { Size } from "../../recipes/types";
import { describeOptions } from "../../recipes/resolve";
import { useTheme } from "../../theme/ThemeContext";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { CupArt, CupStackArt, LabelPrinterArt } from "../art";
import { nextStep } from "../engine/game";
import {
  CUP_FULL_MARK,
  type Cup,
  type GameAction,
  type GameState,
  type Order,
} from "../engine/types";

export const TEM_H = 62; // tem 3 dòng: tên món + lựa chọn (topping dài xuống dòng)
const ROW_H = 104;
export const CUP_TRAY_H = TEM_H + ROW_H + 8;

const recipeName = (s: GameState, o: Order) =>
  s.recipes?.find((r) => r.id === o.recipeId)?.name ?? "Món";

/** Vạch đích (ml) của bước kế: chỉ hiện ở chế độ guided (Vừa). */
function targetMark(s: GameState, cup: Cup): number | undefined {
  if (s.config.inputMode !== "guided") return undefined;
  const a = nextStep(s, cup.id)?.amount;
  if (!a) return undefined;
  if ("mark" in a) return a.mark;
  if ("full" in a) return CUP_FULL_MARK[cup.size];
  return undefined;
}

export const CupTray = memo(function CupTray({
  state,
  dispatch,
  width,
}: {
  state: GameState;
  dispatch: (a: GameAction) => void;
  width: number;
}) {
  const { palette } = useTheme();
  const tems = state.orders.filter((o) => o.labelPrinted && !o.cupId);
  const [picked, setPicked] = useState<string>();
  const tem = tems.find((o) => o.id === picked) ?? tems[0];
  const selected = state.cups.find((k) => k.id === state.selectedCupId);

  const slots = state.config.maxCups;
  const fixed = 40 * 2 + 52 + 60 + 8 * 6;
  const cupW = Math.floor(Math.min(56, (width - fixed) / slots - 4));

  const takeCup = (size: Size) =>
    tem && dispatch({ type: "takeCup", size, orderId: tem.id });

  return (
    <View
      style={{
        width,
        height: CUP_TRAY_H,
        backgroundColor: palette.surface,
        borderTopWidth: 1,
        borderColor: palette.line,
      }}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ height: TEM_H, flexGrow: 0 }}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 8, paddingTop: 4 }}
      >
        {tems.map((o) => {
          const on = o.id === tem?.id;
          const r = state.recipes?.find((x) => x.id === o.recipeId);
          return (
            <Pressable
              key={o.id}
              onPress={() => setPicked(o.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Tem ${recipeName(state, o)}, ${describeOptions(o.options, r)}`}
              style={{
                width: 176,
                height: TEM_H - 6,
                paddingHorizontal: 6,
                justifyContent: "center",
                borderRadius: 6,
                borderWidth: on ? 2 : 1,
                borderColor: on ? palette.accentDeep : palette.line,
                backgroundColor: on ? palette.accentSoft : palette.surface,
              }}
            >
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={{ fontSize: 12, fontWeight: "700", color: palette.ink }}
              >
                {o.options.size} · {recipeName(state, o)}
              </Text>
              <Text
                numberOfLines={2}
                maxFontSizeMultiplier={1.2}
                style={{ fontSize: 11, lineHeight: 14, color: palette.muted }}
              >
                {describeOptions(o.options, r).replace(/^Size \w · /, "")}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={{
          height: ROW_H,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 8,
        }}
      >
        {(["M", "L"] as const).map((size) => (
          <Pressable
            key={size}
            onPress={() => takeCup(size)}
            disabled={!tem}
            accessibilityRole="button"
            accessibilityLabel={`Lấy ly size ${size}`}
            style={{ width: 40, minHeight: 60, opacity: tem ? 1 : 0.5 }}
          >
            <CupStackArt size={size} width={40} />
          </Pressable>
        ))}
        <View
          accessible
          accessibilityLabel={
            tems.length ? `Máy in tem, ${tems.length} tem chờ` : "Máy in tem"
          }
        >
          <LabelPrinterArt width={52} height={52} printing={tems.length > 0} />
        </View>

        <View style={{ flex: 1, flexDirection: "row", gap: 4 }}>
          {state.cups.map((k) => {
            const o = state.orders.find((x) => x.id === k.orderId);
            const on = k.id === state.selectedCupId;
            const name = o ? recipeName(state, o) : "";
            return (
              <Pressable
                key={k.id}
                onPress={() => dispatch({ type: "selectCup", cupId: k.id })}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Ly ${k.size} ${name}${on ? ", đang chọn" : ""}`}
                style={{
                  width: cupW + 4,
                  alignItems: "center",
                  borderRadius: 8,
                  borderWidth: 2,
                  borderColor: on ? palette.accentDeep : "transparent",
                  backgroundColor: on ? palette.accentSoft : undefined,
                }}
              >
                <CupArt
                  cup={k}
                  width={cupW}
                  targetMark={on ? targetMark(state, k) : undefined}
                />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 10, color: palette.muted, maxWidth: cupW }}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() =>
            selected && dispatch({ type: "discard", cupId: selected.id })
          }
          disabled={!selected}
          accessibilityRole="button"
          accessibilityLabel="Đổ bỏ ly đang chọn"
          style={{
            width: 60,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 8,
            borderWidth: 1.5,
            borderColor: palette.red,
            opacity: selected ? 1 : 0.4,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: "600", color: palette.red }}>
            Đổ bỏ
          </Text>
        </Pressable>
      </View>
    </View>
  );
});
