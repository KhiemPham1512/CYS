// Màn chơi một ca (màn dọc, spec §5.2): trên hàng khách; giữa quầy vuốt ngang 3 khu + nút quay lưng
// sang bàn trân châu; dưới khay ly + tem, rồi Hud. Hết ca → onEnd(kết quả).
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Animated,
  BackHandler,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import type { IngredientId } from "../../recipes/ingredients";
import { useTheme } from "../../theme/ThemeContext";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { GameSetup, ShiftResult } from "../engine/types";
import { CupTray, CUP_TRAY_H } from "./CupTray";
import { CustomerRow, customerSlot } from "./CustomerRow";
import { Hud, HUD_H } from "./Hud";
import { idleHint } from "./feed";
import { RecipeCard } from "./RecipeCard";
import type { ZoneProps } from "./types";
import { useGame } from "./useGame";
import { ColdZone, IceCounterZone, PearlTable, TeaZone } from "./zones";

const MAX_W = 480; // web máy tính: giữ khung dọc như điện thoại
const TABS_H = 44;
const EASY_CARD_H = 132; // dòng tên món + 3 bước

const ZONES: { label: string; Zone: (p: ZoneProps) => React.ReactElement }[] = [
  { label: "Tủ lạnh", Zone: ColdZone },
  { label: "Bàn đá", Zone: IceCounterZone },
  { label: "Tủ trà", Zone: TeaZone },
];

export function PlayScreen({
  setup,
  toppingLayout,
  onEnd,
  onQuit,
  onVibrate,
}: {
  setup: GameSetup;
  toppingLayout: IngredientId[];
  onEnd: (result: ShiftResult) => void;
  onQuit: () => void;
  onVibrate?: () => void; // rung máy theo Cài đặt (G12 feedback.ts); thiếu thì không rung
}) {
  const { palette } = useTheme();
  const [box, setBox] = useState<{ w: number; h: number }>();
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: Math.min(width, MAX_W), h: height });
  };
  return (
    <View
      onLayout={onLayout}
      style={{ flex: 1, alignItems: "center", backgroundColor: palette.bg }}
    >
      {box && (
        <Shift
          setup={setup}
          toppingLayout={toppingLayout}
          onEnd={onEnd}
          onQuit={onQuit}
          onVibrate={onVibrate}
          width={box.w}
          height={box.h}
        />
      )}
    </View>
  );
}

function Shift({
  setup,
  toppingLayout,
  onEnd,
  onQuit,
  onVibrate,
  width: W,
  height: H,
}: {
  setup: GameSetup;
  toppingLayout: IngredientId[];
  onEnd: (result: ShiftResult) => void;
  onQuit: () => void;
  onVibrate?: () => void;
  width: number;
  height: number;
}) {
  const { palette } = useTheme();
  const reduceMotion = useReduceMotion();
  const { state, dispatch, bubbles, flash } = useGame(setup, {
    onEnd,
    onVibrate,
  });
  const cfg = state.config;
  // Nút quay lại Android giữa ca: tạm dừng (thanh tab đã ẩn, khỏi thoát nhầm); đang dừng thì để App xử lý.
  const running = !state.paused && !state.over;
  useEffect(() => {
    if (!running) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      dispatch({ type: "pause" });
      return true;
    });
    return () => sub.remove();
  }, [running, dispatch]);
  const [zone, setZone] = useState(0);
  const [back, setBack] = useState(false); // quay lưng: bàn trân châu
  const [peekCup, setPeekCup] = useState<string>();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);

  // Rung hình khi sai (spec §5.5); giảm chuyển động thì bỏ.
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!flash.shake || reduceMotion) return;
    shake.setValue(0);
    Animated.sequence(
      [8, -8, 5, -5, 0].map((v) =>
        Animated.timing(shake, {
          toValue: v,
          duration: 45,
          useNativeDriver: true,
        })
      )
    ).start();
  }, [flash.key, flash.shake, reduceMotion, shake]);

  const easy = cfg.hint === "always";
  const sel = state.selectedCupId;
  const custH = customerSlot(W, cfg.maxCustomers).h;
  const cardH = easy ? EASY_CARD_H : 0;
  const zoneH = Math.max(120, H - custH - TABS_H - cardH - CUP_TRAY_H - HUD_H);
  const zp = { state, dispatch, toppingLayout, width: W, height: zoneH };

  const goZone = (i: number) => {
    setBack(false);
    setZone(i);
    pager.current?.scrollTo({ x: i * W, animated: !reduceMotion });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / W);
    if (i !== zone && i >= 0 && i < ZONES.length) setZone(i);
  };
  const peek = () => {
    const cup = state.cups.find((k) => k.id === sel);
    if (!cup) return;
    dispatch({ type: "peek", orderId: cup.orderId });
    setPeekCup(cup.id);
  };

  const tab = (on: boolean) => ({
    flex: 1,
    minHeight: TABS_H - 6,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderRadius: 8,
    backgroundColor: on ? palette.accentSoft : undefined,
  });
  const tabText = (on: boolean) => ({
    fontSize: 13,
    fontWeight: on ? ("700" as const) : ("500" as const),
    color: on ? palette.accentDeep : palette.muted,
  });

  return (
    <View style={{ width: W, height: H }}>
      <Animated.View
        style={{ width: W, height: H, transform: [{ translateX: shake }] }}
      >
        <CustomerRow
          state={state}
          dispatch={dispatch}
          bubbles={bubbles}
          width={W}
        />

        <View
          accessibilityRole="tablist"
          style={{
            height: TABS_H,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 6,
            borderTopWidth: 1,
            borderColor: palette.line,
            backgroundColor: palette.surface,
          }}
        >
          {ZONES.map((z, i) => {
            const on = !back && zone === i;
            return (
              <Pressable
                key={z.label}
                onPress={() => goZone(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={tab(on)}
              >
                <Text style={tabText(on)}>{z.label}</Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setBack((b) => !b)}
            accessibilityRole="tab"
            accessibilityState={{ selected: back }}
            accessibilityLabel="Quay lưng: bàn trân châu"
            style={[tab(back), { flex: 1.3 }]}
          >
            <Text style={tabText(back)}>↺ Trân châu</Text>
          </Pressable>
        </View>

        {easy && (
          <View style={{ height: cardH, paddingHorizontal: 6, paddingTop: 4 }}>
            {sel ? (
              <RecipeCard
                state={state}
                cupId={sel}
                mode="always"
                maxHeight={cardH - 6}
              />
            ) : (
              <View
                style={{
                  flex: 1,
                  marginBottom: 6,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: palette.line,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    color: palette.muted,
                    textAlign: "center",
                  }}
                  maxFontSizeMultiplier={1.3}
                >
                  {idleHint(state)}
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={{ width: W, height: zoneH }}>
          <View
            style={{ opacity: back ? 0 : 1 }}
            pointerEvents={back ? "none" : "auto"}
            importantForAccessibility={back ? "no-hide-descendants" : "auto"}
          >
            <ScrollView
              ref={pager}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={32}
              style={{ width: W, height: zoneH }}
            >
              {ZONES.map(({ label, Zone }) => (
                <View key={label} style={{ width: W, height: zoneH }}>
                  <Zone {...zp} />
                </View>
              ))}
            </ScrollView>
          </View>
          {back && (
            <View style={{ position: "absolute", left: 0, top: 0 }}>
              <PearlTable {...zp} />
            </View>
          )}
          {!easy && peekCup && peekCup === sel && (
            <View
              style={{
                position: "absolute",
                left: 6,
                right: 6,
                top: 4,
              }}
            >
              <RecipeCard
                state={state}
                cupId={peekCup}
                mode="peek"
                maxHeight={zoneH - 8}
                onClose={() => setPeekCup(undefined)}
              />
            </View>
          )}
        </View>

        <CupTray state={state} dispatch={dispatch} width={W} />
        <Hud
          leftMs={cfg.shiftMs - state.now}
          score={state.score}
          flash={flash}
          peekPenalty={easy ? undefined : cfg.peekPenalty}
          canPeek={!!sel && peekCup !== sel}
          onPeek={peek}
          onPause={() => dispatch({ type: "pause" })}
        />
      </Animated.View>

      {(state.paused || state.over) && (
        <Overlay
          over={state.over}
          onResume={() => dispatch({ type: "resume" })}
          onQuit={onQuit}
        />
      )}
    </View>
  );
}

function Overlay({
  over,
  onResume,
  onQuit,
}: {
  over: boolean;
  onResume: () => void;
  onQuit: () => void;
}) {
  const { palette } = useTheme();
  const btn = {
    minHeight: 48,
    alignSelf: "stretch" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderRadius: 8,
  };
  return (
    <View
      accessibilityViewIsModal
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.45)",
      }}
    >
      <View
        style={{
          width: 260,
          alignItems: "center",
          gap: 12,
          padding: 20,
          borderRadius: 20,
          backgroundColor: palette.surface,
        }}
      >
        <Text
          accessibilityRole="header"
          style={{ fontSize: 24, fontWeight: "700", color: palette.ink }}
        >
          {over ? "Hết ca" : "Tạm dừng"}
        </Text>
        {!over && (
          <>
            <Pressable
              onPress={onResume}
              accessibilityRole="button"
              style={[btn, { backgroundColor: palette.accentDeep }]}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: palette.onAccent,
                }}
              >
                Chơi tiếp
              </Text>
            </Pressable>
            <Pressable
              onPress={onQuit}
              accessibilityRole="button"
              style={[
                btn,
                { borderWidth: 1.5, borderColor: palette.accentDeep },
              ]}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  color: palette.accentDeep,
                }}
              >
                Bỏ ca
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}
