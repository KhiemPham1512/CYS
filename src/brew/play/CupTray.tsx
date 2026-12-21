// Khay dưới màn chơi: hàng 1 máy in tem + dải tem chờ; hàng 2 các ly đang làm + Đổ bỏ.
// Tem đang chọn nâng lên PlayScreen (một tem chờ thì PlayScreen tự chọn); chạm tem → về Bàn đá.
import { memo } from "react";
import { ScrollView, View } from "react-native";
import { describeOptions } from "../../recipes/resolve";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { CupArt, LabelPrinterArt } from "../art";
import { nextStep } from "../engine/game";
import {
  CUP_FULL_MARK,
  type Cup,
  type GameAction,
  type GameState,
  type Order,
} from "../engine/types";
import { GAME, GAME_FONT } from "./gameTheme";
import { RoundButton } from "./RoundButton";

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
  temOrderId,
  onPickTem,
}: {
  state: GameState;
  dispatch: (a: GameAction) => void;
  width: number;
  temOrderId?: string;
  onPickTem: (orderId: string) => void;
}) {
  const tems = state.orders.filter((o) => o.labelPrinted && !o.cupId);
  const selected = state.cups.find((k) => k.id === state.selectedCupId);

  const slots = state.config.maxCups;
  const fixed = 64 + 8 * 4;
  const cupW = Math.floor(
    Math.min(56, (width - fixed) / Math.max(1, slots) - 4)
  );

  return (
    <View
      style={{
        width,
        height: CUP_TRAY_H,
        backgroundColor: GAME.surface,
        borderTopWidth: 1,
        borderColor: GAME.line,
      }}
    >
      <View
        style={{
          height: TEM_H,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 8,
          gap: 6,
        }}
      >
        <View
          accessible
          accessibilityLabel={
            tems.length ? `Máy in tem, ${tems.length} tem chờ` : "Máy in tem"
          }
        >
          <LabelPrinterArt width={52} height={52} printing={tems.length > 0} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1, height: TEM_H }}
          contentContainerStyle={{
            gap: 6,
            paddingRight: 8,
            alignItems: "center",
          }}
        >
          {tems.map((o) => {
            const on = o.id === temOrderId;
            const r = state.recipes?.find((x) => x.id === o.recipeId);
            return (
              <Pressable
                key={o.id}
                onPress={() => onPickTem(o.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Tem ${recipeName(state, o)}, ${describeOptions(o.options, r)}`}
                style={{
                  width: 176,
                  height: TEM_H - 6,
                  paddingHorizontal: 6,
                  justifyContent: "center",
                  borderRadius: 8,
                  borderWidth: on ? 2 : 1,
                  borderColor: on ? GAME.grape : GAME.line,
                  backgroundColor: on ? GAME.bg : GAME.surface,
                }}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  style={{
                    fontFamily: GAME_FONT.semi,
                    fontSize: 12,
                    color: GAME.ink,
                  }}
                >
                  {o.options.size} · {recipeName(state, o)}
                </Text>
                <Text
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.2}
                  style={{ fontSize: 11, lineHeight: 14, color: GAME.muted }}
                >
                  {describeOptions(o.options, r).replace(/^Size \w · /, "")}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View
        style={{
          height: ROW_H,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 8,
        }}
      >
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
                  borderColor: on ? GAME.mint : "transparent",
                  backgroundColor: on ? GAME.bg : undefined,
                }}
              >
                <CupArt
                  cup={k}
                  width={cupW}
                  targetMark={on ? targetMark(state, k) : undefined}
                />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 10, color: GAME.muted, maxWidth: cupW }}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <RoundButton
          kind="discard"
          icon="trash"
          label="Đổ bỏ"
          a11y="Đổ bỏ ly đang chọn"
          disabled={!selected}
          onPress={() =>
            selected && dispatch({ type: "discard", cupId: selected.id })
          }
        />
      </View>
    </View>
  );
});
