// Ô gọi món theo quầy thật: tường gạch men xanh trắng, khung inox, bệ inox phía trước.
// Khách (children) đứng sau bệ: phần dưới bị bệ che, nảy lên từ sau bệ khi tới.
import { useId, type ReactNode } from "react";
import { View } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Pattern,
  Rect,
  Stop,
} from "react-native-svg";

const TILE = "#DCEBF7";
const GROUT = "#FFFFFF";
const STEEL = "#C7CFD7";
const STEEL_D = "#97A3AF";
const STEEL_L = "#E9EEF2";
const INSIDE = "#F7F3EA";

/** Kích thước chuẩn: rộng `width`, cao 0,9 × rộng. Ô trống chứa khách rộng ~80% (xem `windowInner`). */
export function windowInner(width: number) {
  const pad = width * 0.1;
  return {
    left: pad,
    top: width * 0.08,
    width: width - pad * 2,
    height: width * 0.66,
  };
}

export function OrderWindowArt({
  width,
  children,
}: {
  width: number;
  children?: ReactNode;
}) {
  const h = width * 0.9;
  const inner = windowInner(width);
  const ledgeTop = inner.top + inner.height;
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""); // nhiều ô trên một trang web: id SVG không được trùng
  return (
    <View style={{ width, height: h }}>
      <Svg
        width={width}
        height={h}
        viewBox={`0 0 ${width} ${h}`}
        style={{ position: "absolute" }}
      >
        <Defs>
          <Pattern
            id={`tile${id}`}
            width={width / 6}
            height={width / 6}
            patternUnits="userSpaceOnUse"
          >
            <Rect width={width / 6} height={width / 6} fill={GROUT} />
            <Rect
              x={1}
              y={1}
              width={width / 6 - 2}
              height={width / 6 - 2}
              rx={2}
              fill={TILE}
            />
          </Pattern>
          <LinearGradient id={`steel${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={STEEL_L} />
            <Stop offset="1" stopColor={STEEL} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={h} fill={`url(#tile${id})`} />
        <Rect
          x={inner.left - 6}
          y={inner.top - 6}
          width={inner.width + 12}
          height={inner.height + 6}
          rx={4}
          fill={STEEL_D}
        />
        <Rect
          x={inner.left}
          y={inner.top}
          width={inner.width}
          height={inner.height}
          fill={INSIDE}
        />
        <Rect
          x={0}
          y={ledgeTop}
          width={width}
          height={h - ledgeTop}
          fill={`url(#steel${id})`}
        />
        <Rect x={0} y={ledgeTop} width={width} height={3} fill={STEEL_D} />
      </Svg>
      <View
        style={{
          position: "absolute",
          left: inner.left,
          top: inner.top,
          width: inner.width,
          height: inner.height,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        {children}
      </View>
    </View>
  );
}
