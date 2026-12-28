import type { ComponentRef, Ref } from "react";
import { Platform, Text, View } from "react-native";
import { teaLayout, type TeaSheet } from "./teaLayout";

const INK = "#111111";
const BLUE = "#1F3FAE";
const GREY = "#D9D9D9";
const SERIF = Platform.select({ ios: "Times New Roman", default: "serif" });

type Props = {
  sheet: TeaSheet;
  width: number;
  shotRef: Ref<ComponentRef<typeof View>>;
};

export function TeaPaper({ sheet, width, shotRef }: Props) {
  const g = teaLayout(sheet, width);
  return (
    <View
      ref={shotRef}
      collapsable={false}
      style={{ width, height: g.height, backgroundColor: "#FFFFFF" }}
    >
      {g.heads.map((h, i) => (
        <View
          key={`h${i}`}
          style={{
            position: "absolute",
            left: h.x,
            top: h.y,
            width: h.w,
            height: h.h,
            backgroundColor: GREY,
          }}
        />
      ))}
      {g.rules.map((r, i) => {
        const thick = r.heavy ? 1.6 : 1;
        return (
          <View
            key={`r${i}`}
            style={{
              position: "absolute",
              left: r.x1,
              top: r.y1,
              width: r.x1 === r.x2 ? thick : r.x2 - r.x1,
              height: r.y1 === r.y2 ? thick : r.y2 - r.y1,
              backgroundColor: INK,
            }}
          />
        );
      })}
      {g.texts.map((t, i) => (
        <View
          key={`t${i}`}
          style={{
            position: "absolute",
            left: t.x,
            top: t.y,
            width: t.w,
            height: t.h,
            justifyContent: "center",
            paddingHorizontal: width * 0.004,
          }}
        >
          {t.lines.map((line, j) => (
            <Text
              key={j}
              numberOfLines={1}
              adjustsFontSizeToFit
              allowFontScaling={false}
              style={{
                fontFamily: SERIF,
                fontWeight: "700",
                fontSize: t.fs,
                lineHeight: t.fs * 1.2,
                color: t.filled ? BLUE : INK,
                textAlign: t.align,
              }}
            >
              {line || " "}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
