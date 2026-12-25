// Màn chơi một ca (màn dọc, spec §5.2b): trên hàng khách; giữa quầy 3D vuốt ngang 3 khu, vuốt lên/xuống
// quay sang bàn trân châu; dưới khay ly + tem, rồi Hud, kèm ToolsRing phủ góc phải. Hết ca → onEnd(kết quả).
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from "react-native";
import type { IngredientId } from "../../recipes/ingredients";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeContext";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { GameSetup, ShiftResult } from "../engine/types";
import { Counter3D } from "../three/Counter3D";
import { BENCH_ZONE } from "../three/rig";
import { CheesePour } from "./CheesePour";
import { CupTray, CUP_TRAY_H } from "./CupTray";
import { CustomerRow } from "./CustomerRow";
import { GAME } from "./gameTheme";
import { Hud, HUD_H } from "./Hud";
import { playHeights } from "./layout";
import type { FilledCups } from "./MeasuredCups";
import { bottleFor, MEASURE_SECONDS, type CupCc } from "./measure";
import { MeasurePour } from "./MeasurePour";
import { LinePour } from "./LinePour";
import { FILL_RATE, shownTarget, teaPlan } from "./pour";
import { RecipeCard } from "./RecipeCard";
import { SwipeScoop } from "./SwipeScoop";
import { ToolsRing } from "./ToolsRing";
import { useGame } from "./useGame";
import { planFor, scoopText, scoopUnitText } from "./zones/logic";
import {
  CHEESE_MAX,
  cheeseAction,
  cheeseStart,
  swipeAction,
  type ZoomItem,
} from "./zoom";

const MAX_W = 480; // web máy tính: giữ khung dọc như điện thoại
const NO_SELECT = { userSelect: "none" } as ViewStyle; // web: kéo ca không bôi đen chữ

export function PlayScreen({
  setup,
  toppingLayout,
  onEnd,
  onQuit,
  onVibrate,
  showFps,
}: {
  setup: GameSetup;
  toppingLayout: IngredientId[];
  onEnd: (result: ShiftResult) => void;
  onQuit: () => void;
  onVibrate?: () => void; // rung máy theo Cài đặt (G12 feedback.ts); thiếu thì không rung
  showFps?: boolean;
}) {
  const [box, setBox] = useState<{ w: number; h: number }>();
  // Camera khoét màn, thanh trạng thái, thanh điều hướng: mỗi máy một khác, chừa đúng phần máy báo
  // rồi đo phần còn lại để xếp màn chơi vào giữa.
  const insets = useSafeAreaInsets();
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: Math.min(width, MAX_W), h: height });
  };
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: GAME.bg,
        ...NO_SELECT,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View onLayout={onLayout} style={{ flex: 1, alignItems: "center" }}>
        {box && (
          <Shift
            setup={setup}
            toppingLayout={toppingLayout}
            onEnd={onEnd}
            onQuit={onQuit}
            onVibrate={onVibrate}
            showFps={showFps}
            width={box.w}
            height={box.h}
          />
        )}
      </View>
    </View>
  );
}

function Shift({
  setup,
  toppingLayout,
  onEnd,
  onQuit,
  onVibrate,
  showFps,
  width: W,
  height: H,
}: {
  setup: GameSetup;
  toppingLayout: IngredientId[];
  onEnd: (result: ShiftResult) => void;
  onQuit: () => void;
  onVibrate?: () => void;
  showFps?: boolean;
  width: number;
  height: number;
}) {
  const reduceMotion = useReduceMotion();
  const [lineTea, setLineTea] = useState<IngredientId>(); // đang mở màn rót theo Vạch ly
  const [measuring, setMeasuring] = useState<{
    item: IngredientId;
    size: CupCc;
  }>();
  const [filled, setFilled] = useState<FilledCups>({});
  const [zoomed, setZoomed] = useState<ZoomItem>();
  const zooming = Boolean(lineTea || measuring || zoomed);
  const { state, dispatch, bubbles, flash } = useGame(setup, {
    onEnd,
    onVibrate,
    frozen: zooming,
  });
  const cfg = state.config;
  // Nút quay lại Android giữa ca: tạm dừng (thanh tab đã ẩn, khỏi thoát nhầm); đang dừng thì để App xử lý.
  const running = !state.paused && !state.over;
  useEffect(() => {
    if (!running) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (zooming) return false;
      dispatch({ type: "pause" });
      return true;
    });
    return () => sub.remove();
  }, [running, dispatch, zooming]);

  const [zone, setZone] = useState(BENCH_ZONE);
  const [back, setBack] = useState(false); // quay lưng: bàn trân châu
  const [temOrderId, setTemOrderId] = useState<string | undefined>(undefined);
  const [peekCup, setPeekCup] = useState<string>();

  const waitingTems = state.orders.filter((o) => o.labelPrinted && !o.cupId);
  const onlyWaitingId =
    waitingTems.length === 1 ? waitingTems[0].id : undefined;
  const stillWaiting =
    temOrderId !== undefined && waitingTems.some((o) => o.id === temOrderId);

  // Tự chọn khi chỉ còn 1 tem chờ; bỏ chọn ngay khi tem đã thành ly hoặc biến mất.
  useEffect(() => {
    if (onlyWaitingId !== undefined) {
      if (temOrderId !== onlyWaitingId) setTemOrderId(onlyWaitingId);
      return;
    }
    if (temOrderId !== undefined && !stillWaiting) {
      setTemOrderId(undefined);
    }
  }, [onlyWaitingId, temOrderId, stillWaiting]);

  const effectiveTemId =
    onlyWaitingId ?? (stillWaiting ? temOrderId : undefined);
  const pickedOrder = effectiveTemId
    ? waitingTems.find((o) => o.id === effectiveTemId)
    : undefined;
  const glowSize = pickedOrder?.options.size;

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
  // Dễ: thẻ công thức có dải riêng cố định trên cảnh (nổi thì che kệ ly; đổi cao thì cảnh giật khung)
  const { slotMax, cardH, sceneH } = playHeights(
    W,
    H,
    cfg.maxCustomers,
    easy,
    CUP_TRAY_H + HUD_H
  );

  const onZone = (i: number) => {
    setBack(false);
    setZone(i);
  };

  const onPickTem = (orderId: string) => {
    setTemOrderId(orderId);
    if (zone !== BENCH_ZONE) setZone(BENCH_ZONE);
    if (back) setBack(false);
  };

  const peek = () => {
    const cup = state.cups.find((k) => k.id === sel);
    if (!cup) return;
    dispatch({ type: "peek", orderId: cup.orderId });
    setPeekCup(cup.id);
  };

  const selCup = state.cups.find((k) => k.id === sel);
  const lineCup = lineTea && selCup;
  const linePlan = lineTea && teaPlan(state, lineTea);

  const bottle = measuring && bottleFor(state, measuring.item);

  const recipeOverlay =
    !easy && peekCup && peekCup === sel ? (
      <RecipeCard
        state={state}
        cupId={peekCup}
        mode="peek"
        maxHeight={sceneH - 16}
        onClose={() => setPeekCup(undefined)}
      />
    ) : undefined;

  return (
    <View style={{ width: W, height: H, backgroundColor: GAME.bg }}>
      <Animated.View
        style={{ width: W, height: H, transform: [{ translateX: shake }] }}
      >
        <CustomerRow
          state={state}
          dispatch={dispatch}
          bubbles={bubbles}
          width={W}
          slotMax={slotMax}
        />

        {easy && (
          <View style={{ height: cardH, paddingHorizontal: 6, paddingTop: 4 }}>
            {sel && (
              <RecipeCard
                state={state}
                cupId={sel}
                mode="always"
                maxHeight={cardH - 6}
              />
            )}
          </View>
        )}

        <Counter3D
          state={state}
          dispatch={dispatch}
          toppingLayout={toppingLayout}
          width={W}
          height={sceneH}
          zone={zone}
          back={back}
          onZone={onZone}
          onBack={setBack}
          onLine={setLineTea}
          filled={filled}
          onMeasure={(item, size) => setMeasuring({ item, size })}
          onZoom={setZoomed}
          onEmpty={(size) =>
            setFilled((prev) => ({ ...prev, [size]: undefined }))
          }
          temOrderId={effectiveTemId}
          glowSize={glowSize}
          showFps={showFps}
          overlay={recipeOverlay}
        />

        <CupTray
          state={state}
          dispatch={dispatch}
          width={W}
          temOrderId={effectiveTemId}
          onPickTem={onPickTem}
        />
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

      <ToolsRing
        state={state}
        dispatch={dispatch}
        reduceMotion={reduceMotion}
      />

      {lineTea && lineCup && (
        <LinePour
          cup={lineCup}
          item={lineTea}
          target={linePlan?.target}
          lineTarget={shownTarget(state, linePlan?.target, lineCup.size)}
          rate={FILL_RATE[cfg.difficulty]}
          showNumber={easy}
          width={W}
          height={H}
          onDone={(amount) => {
            if (amount)
              dispatch({ type: "pour", item: lineTea, amount, into: "cup" });
            setLineTea(undefined);
          }}
        />
      )}

      {measuring && bottle && (
        <MeasurePour
          item={measuring.item}
          size={measuring.size}
          unit={bottle.unit}
          target={cfg.inputMode === "free" ? undefined : bottle.target}
          rate={measuring.size / MEASURE_SECONDS[cfg.difficulty]}
          showNumber={easy}
          width={W}
          height={H}
          onDone={(n) => {
            if (n > 0)
              setFilled((prev) => ({
                ...prev,
                [measuring.size]: {
                  item: measuring.item,
                  amount: { n, unit: bottle.unit },
                },
              }));
            setMeasuring(undefined);
          }}
        />
      )}

      {zoomed && selCup && zoomed !== "kem_cheese" && (
        <SwipeScoop
          cup={selCup}
          item={zoomed}
          count={scoopText(state, zoomed)}
          unit={scoopUnitText(state, zoomed)}
          width={W}
          height={H}
          onScoop={(n) => dispatch(swipeAction(state, zoomed, n))}
          onDone={() => setZoomed(undefined)}
        />
      )}

      {zoomed === "kem_cheese" && selCup && (
        <CheesePour
          cup={selCup}
          from={cheeseStart(state)}
          target={shownTarget(
            state,
            planFor(state, zoomed).target,
            selCup.size
          )}
          rate={CHEESE_MAX / MEASURE_SECONDS[cfg.difficulty]}
          showNumber={easy}
          width={W}
          height={H}
          onDone={(level) => {
            const pour = cheeseAction(cheeseStart(state), level);
            if (pour) dispatch(pour);
            setZoomed(undefined);
          }}
        />
      )}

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
