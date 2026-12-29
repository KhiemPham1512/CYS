import { useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Marker } from "./entrance";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

type Props<T> = {
  label: string;
  options: { key: T; label: string }[];
  value: T | null;
  onChange: (key: T) => void;
};

function Options<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
  line,
}: Props<T> & { line: boolean }) {
  const [boxes, setBoxes] = useState<
    Record<string, { x: number; width: number }>
  >({});
  const touch = useWindowDimensions().width < WIDE_LAYOUT;
  const box = boxes[String(value)];
  return (
    <View
      key={options.map((o) => o.label).join()}
      style={[line ? styles.tabs : styles.track, touch && styles.touch]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {line ? null : <View style={[styles.groove, touch && styles.inset]} />}
      {box ? (
        <Marker
          box={box}
          style={line ? styles.underline : [styles.thumb, touch && styles.dip]}
        />
      ) : null}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={String(o.key)}
            style={line ? styles.tab : styles.segment}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setBoxes((b) => ({ ...b, [String(o.key)]: { x, width } }));
            }}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            aria-checked={on}
          >
            <Text
              style={[line ? styles.tabText : styles.text, on && styles.textOn]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const Segmented = <T extends string | number | boolean>(
  props: Props<T>
) => <Options {...props} line={false} />;

export const Tabs = <T extends string | number | boolean>(props: Props<T>) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.scroll}
  >
    <Options {...props} line />
  </ScrollView>
);

const styles = themedStyles((c: Palette) => ({
  scroll: { flexGrow: 0, flexShrink: 1 },
  track: {
    flexDirection: "row",
    height: 32,
    paddingHorizontal: 3,
    alignSelf: "flex-start",
  },
  tabs: { flexDirection: "row", height: 36, gap: 20 },
  touch: { height: 44 },
  groove: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  inset: { top: 5, bottom: 5 },
  thumb: {
    top: 3,
    bottom: 3,
    borderRadius: 6,
    backgroundColor: c.accentSoft,
  },
  dip: { top: 8, bottom: 8 },
  underline: { bottom: 0, height: 2, backgroundColor: c.accentDeep },
  segment: {
    minWidth: 64,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tab: { justifyContent: "center" },
  text: { fontSize: 13, fontWeight: "500", color: c.muted },
  tabText: { fontSize: 14, fontWeight: "500", color: c.muted },
  textOn: { fontWeight: "700", color: c.accentDeep },
}));
