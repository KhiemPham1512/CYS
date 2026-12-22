// Ca đang cầm trên tay, phủ trên cảnh 3D. Mực nước và vị trí nằm trong thành phần này (điều khiển qua ref)
// để lúc trà dâng hay kéo ca không vẽ lại cả cảnh 3D.
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Animated, View, type GestureResponderEvent } from "react-native";
import { Text } from "../../ui/Text";
import { GAME, GAME_FONT } from "./gameTheme";
import { Jug, JUG_H, JUG_W } from "./Jug";
import { PITCHER_GAUGE_MAX } from "./pour";

const TICK_MS = 50;
const PAD = 6;
const DOCK_SCALE = 0.5; // nằm chờ thì thu nhỏ để không che thùng trà
const FINGER_GAP = 26; // ca lệch khỏi ngón tay để còn thấy vạch

export type HandHandle = {
  ml: () => number;
  fill: () => void; // trà dâng tiếp từ mực đang có
  stop: () => void;
  empty: () => void; // đổ lại thùng
  move: (x: number, y: number) => void; // theo ngón tay (tọa độ trong cảnh)
  dock: () => void; // về góc phải dưới
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(Math.max(lo, hi), v));

export const HandPitcher = forwardRef<
  HandHandle,
  {
    color: string;
    rate: number; // ml mỗi giây
    fixedMl?: number; // ca chung đang kéo: mực nước lấy từ ván chơi
    target?: number;
    showNumber: boolean;
    label: string;
    width: number;
    height: number;
    grab?: {
      onGrant: (e: GestureResponderEvent) => void;
      onMove: (e: GestureResponderEvent) => void;
      onRelease: (e: GestureResponderEvent) => void;
      onTerminate: () => void;
    };
  }
>(function HandPitcher(
  { color, rate, fixedMl, target, showNumber, label, width, height, grab },
  ref
) {
  // Góc phải dưới (mặt quầy trống ở cả ba khu); thu nhỏ quanh tâm nên bù phần co lại.
  const shrink = (1 - DOCK_SCALE) / 2;
  const dockAt = {
    x: width - JUG_W * (1 - shrink) - PAD,
    y: height - JUG_H * (1 - shrink) - PAD,
  };
  const scale = useRef(new Animated.Value(DOCK_SCALE)).current;
  const pos = useRef(new Animated.ValueXY(dockAt)).current;
  const mlRef = useRef(0);
  const [ml, setMl] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);

  useImperativeHandle(ref, () => ({
    ml: () => mlRef.current,
    fill: () => {
      stop();
      let last = Date.now();
      timer.current = setInterval(() => {
        const now = Date.now();
        mlRef.current = Math.min(
          PITCHER_GAUGE_MAX,
          mlRef.current + ((now - last) / 1000) * rate
        );
        last = now;
        setMl(mlRef.current);
      }, TICK_MS);
    },
    stop,
    empty: () => {
      stop();
      mlRef.current = 0;
      setMl(0);
    },
    move: (x, y) => {
      const left = x - JUG_W - FINGER_GAP;
      scale.setValue(1);
      pos.setValue({
        x: left < PAD ? x + FINGER_GAP : left,
        y: clamp(y - JUG_H / 2, 0, height - JUG_H),
      });
    },
    dock: () => {
      scale.setValue(DOCK_SCALE);
      pos.setValue(dockAt);
    },
  }));

  const level = fixedMl ?? ml;
  const shown = Math.round(level / 10) * 10;
  return (
    <Animated.View
      accessible
      accessibilityLabel={`Đang cầm ca ${label}, ${shown} ml`}
      pointerEvents={grab ? "box-only" : "none"}
      onStartShouldSetResponder={() => grab !== undefined}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grab?.onGrant}
      onResponderMove={grab?.onMove}
      onResponderRelease={grab?.onRelease}
      onResponderTerminate={grab?.onTerminate}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: [...pos.getTranslateTransform(), { scale }],
        maxWidth: width,
      }}
    >
      <Jug ml={level} max={PITCHER_GAUGE_MAX} color={color} target={target} />
      {showNumber && (
        <View
          style={{
            position: "absolute",
            left: 4,
            top: 6,
            paddingHorizontal: 6,
            borderRadius: 8,
            backgroundColor: GAME.ink,
          }}
        >
          <Text
            maxFontSizeMultiplier={1.2}
            style={{
              fontFamily: GAME_FONT.bold,
              fontSize: 14,
              lineHeight: 20,
              color: GAME.surface,
            }}
          >
            {target === undefined ? `${shown}` : `${shown} / ${target}`}
          </Text>
        </View>
      )}
    </Animated.View>
  );
});
