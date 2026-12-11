import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { loopNativeDriver, useReduceMotion } from "../ui/motion";
import { Text } from "../ui/Text";
import { typingFrame } from "./demoFrames";
import type { GuideDemo as Demo } from "./topics";

const TYPE_STEP_MS = 220;
const TAP_CYCLE_MS = 2200;

// Hoạt cảnh minh họa trong trang Hướng dẫn, chạy lặp như ảnh GIF; giảm chuyển động thì đứng yên ở kết quả.
export function GuideDemo({ demo }: { demo: Demo }) {
  return (
    <View
      style={styles.frame}
      accessible
      accessibilityLabel={
        demo.kind === "type"
          ? `Minh họa: gõ ${demo.input}, ra ${demo.result}`
          : `Minh họa: bấm ${demo.items[demo.target]}`
      }
    >
      {demo.kind === "type" ? (
        <TypeDemo demo={demo} />
      ) : (
        <TapDemo demo={demo} />
      )}
    </View>
  );
}

function TypeDemo({ demo }: { demo: Extract<Demo, { kind: "type" }> }) {
  const reduce = useReduceMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setStep((s) => s + 1), TYPE_STEP_MS);
    return () => clearInterval(id);
  }, [reduce]);
  const frame = reduce
    ? { text: demo.input, done: true }
    : typingFrame(demo.input, step);
  const typing = !frame.done && frame.text !== "";
  return (
    <>
      <Text style={styles.name}>{demo.title}</Text>
      {demo.meta ? <Text style={styles.meta}>{demo.meta}</Text> : null}
      <View
        style={[
          styles.input,
          (typing || frame.done) && styles.inputOn,
          frame.done && demo.error && styles.inputError,
        ]}
      >
        <Text style={styles.inputText}>{frame.text}</Text>
        {!frame.done && step % 2 === 0 ? <View style={styles.caret} /> : null}
      </View>
      <Text
        style={[
          styles.result,
          demo.error && styles.resultError,
          !frame.done && styles.invisible,
        ]}
      >
        {demo.result}
      </Text>
    </>
  );
}

function TapDemo({ demo }: { demo: Extract<Demo, { kind: "tap" }> }) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(reduce ? 0.5 : 0)).current;
  useEffect(() => {
    if (reduce) {
      t.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: TAP_CYCLE_MS,
        easing: Easing.linear,
        useNativeDriver: loopNativeDriver,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);
  // Một vòng: chờ, vòng sáng nở ra lúc bấm, ô sáng lên rồi tắt dần.
  const ring = {
    opacity: t.interpolate({
      inputRange: [0, 0.3, 0.35, 0.7, 1],
      outputRange: [0, 0, 0.9, 0, 0],
    }),
    transform: [
      {
        scale: t.interpolate({
          inputRange: [0, 0.3, 0.7, 1],
          outputRange: [0.4, 0.4, 1.6, 1.6],
        }),
      },
    ],
  };
  const glow = {
    opacity: t.interpolate({
      inputRange: [0, 0.3, 0.38, 0.8, 1],
      outputRange: [0, 0, 1, 1, 0],
    }),
  };
  return (
    <View style={demo.row ? styles.rowWrap : styles.colWrap}>
      {demo.items.map((label, i) => {
        const on = i === demo.target;
        return (
          <View
            key={label}
            style={[
              styles.chip,
              demo.row && styles.chipRow,
              on && styles.chipOn,
            ]}
          >
            {on ? (
              <Animated.View pointerEvents="none" style={[styles.glow, glow]} />
            ) : null}
            <Text
              style={[styles.chipText, on && styles.chipTextOn]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {on ? (
              <Animated.View pointerEvents="none" style={[styles.ring, ring]} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  frame: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.bg,
    padding: 14,
    gap: 6,
    minHeight: 132,
    justifyContent: "center",
  },
  name: { fontSize: 16, fontWeight: "700", color: c.ink },
  meta: { fontSize: 13, color: c.muted },
  input: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    marginTop: 4,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  inputOn: { borderColor: c.accent },
  inputError: { borderColor: c.red },
  inputText: { fontSize: 18, fontWeight: "600", color: c.ink },
  caret: { width: 2, height: 22, marginLeft: 1, backgroundColor: c.accent },
  result: { fontSize: 15, fontWeight: "600", color: c.accentDeep },
  resultError: { color: c.red },
  invisible: { opacity: 0 },
  colWrap: { gap: 8 },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    justifyContent: "center",
    overflow: "visible",
  },
  chipRow: { flexGrow: 1, alignItems: "center" },
  chipOn: { borderColor: c.accent },
  glow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 7,
    backgroundColor: c.accentSoft,
  },
  chipText: { fontSize: 15, color: c.ink },
  chipTextOn: { color: c.accentDeep, fontWeight: "700" },
  ring: {
    position: "absolute",
    alignSelf: "center",
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: c.accent,
  },
}));
