// Nút Dụng cụ cố định góc dưới phải; chạm để bung vòng cung 7 thao tác, giữ mở để làm liền nhiều bước.
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable as RNPressable,
  StyleSheet,
  View,
} from "react-native";
import type { GameAction, GameState } from "../engine/types";
import { RoundButton } from "./RoundButton";
import { TOOLS, toolAction, toolEnabled, type ToolId } from "./tools";

export type ToolsRingProps = {
  state: GameState;
  dispatch: (action: GameAction) => void;
  reduceMotion: boolean;
};

const TOOL_SIZE = 52;
const MAIN_SIZE = 56;
// Nhãn 16px + marginTop 4px nằm dưới hình tròn nên tâm hình tròn cao hơn đáy cha 20 + MAIN_SIZE/2.
const MAIN_CENTER_RIGHT = 8 + MAIN_SIZE / 2;
const MAIN_CENTER_BOTTOM = 8 + 20 + MAIN_SIZE / 2;
const SLOT_W = 84;
const SLOT_HALF_W = SLOT_W / 2;
const SLOT_CENTER_BOTTOM = 20 + TOOL_SIZE / 2;

function polar(radius: number, deg: number): { dx: number; dy: number } {
  const rad = (deg * Math.PI) / 180;
  return {
    dx: Math.round(radius * Math.cos(rad)),
    dy: Math.round(radius * Math.sin(rad)),
  };
}

// 2 tầng cung: dây cung giữa hai nút kề nhau ≥ bề ngang ô nhãn (84) để nút và chữ không đè nhau.
const RING_OFFSET: Record<ToolId, { dx: number; dy: number }> = {
  stir: polar(120, 18),
  shake: polar(120, 52),
  muddle: polar(120, 86),
  lidFlat: polar(205, 10),
  lidCheese: polar(205, 35),
  pad: polar(205, 60),
  box: polar(205, 85),
};

export function ToolsRing({ state, dispatch, reduceMotion }: ToolsRingProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    if (open) {
      setMounted(true);
      if (reduceMotion) {
        anim.setValue(1);
        return;
      }
      Animated.timing(anim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
      return;
    }
    if (reduceMotion) {
      anim.setValue(0);
      setMounted(false);
      return;
    }
    Animated.timing(anim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [open, reduceMotion, anim]);

  const runTool = (id: ToolId) => {
    const action = toolAction(state, id);
    if (action) dispatch(action);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {mounted ? (
        <Animated.View
          pointerEvents={open ? "auto" : "none"}
          style={[s.backdrop, { opacity: anim }]}
        >
          <RNPressable
            accessibilityRole="button"
            accessibilityLabel="Đóng dụng cụ"
            onPress={() => setOpen(false)}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}

      {mounted
        ? TOOLS.map((tool) => {
            const { dx, dy } = RING_OFFSET[tool.id];
            const enabled = toolEnabled(state, tool.id);
            const run = () => runTool(tool.id);

            return (
              <Animated.View
                key={tool.id}
                pointerEvents={open ? "auto" : "none"}
                style={[
                  s.slot,
                  {
                    right: MAIN_CENTER_RIGHT + dx - SLOT_HALF_W,
                    bottom: MAIN_CENTER_BOTTOM + dy - SLOT_CENTER_BOTTOM,
                    opacity: anim,
                    transform: [
                      {
                        translateX: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [dx, 0],
                        }),
                      },
                      {
                        translateY: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [dy, 0],
                        }),
                      },
                      {
                        scale: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.3, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <RoundButton
                  kind="tool"
                  icon={tool.id}
                  label={tool.label}
                  a11y={tool.a11y}
                  size={TOOL_SIZE}
                  disabled={!enabled}
                  onPress={tool.hold ? undefined : run}
                  onHoldDone={tool.hold ? run : undefined}
                />
              </Animated.View>
            );
          })
        : null}

      <View style={s.anchor}>
        <RoundButton
          kind="tool"
          icon="tools"
          label="Dụng cụ"
          a11y="Dụng cụ"
          expanded={open}
          onPress={() => setOpen((v) => !v)}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    // Nền kem mờ giữ tương phản cho chữ GAME.ink dưới các nút xung quanh.
    backgroundColor: "rgba(255, 247, 236, 0.78)",
  },
  slot: {
    position: "absolute",
    width: SLOT_W,
    alignItems: "center",
  },
  anchor: {
    position: "absolute",
    right: 8,
    bottom: 8,
  },
});
