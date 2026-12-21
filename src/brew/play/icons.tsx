// Biểu tượng SVG đơn giản, nét dày, dễ nhận ở cỡ 28px cho các nút thao tác 2D.
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

export type IconName =
  | "stir"
  | "shake"
  | "muddle"
  | "lidFlat"
  | "lidCheese"
  | "pad"
  | "box"
  | "trash"
  | "card"
  | "pause"
  | "turn"
  | "tools";

export type GameIconProps = {
  name: IconName;
  size?: number;
  color: string;
};

export function GameIcon({ name, size = 28, color }: GameIconProps) {
  const strokeProps = {
    stroke: color,
    strokeWidth: 2.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {renderPaths(name, color, strokeProps)}
    </Svg>
  );
}

type StrokeProps = {
  stroke: string;
  strokeWidth: number;
  strokeLinecap: "round";
  strokeLinejoin: "round";
};

function renderPaths(name: IconName, color: string, s: StrokeProps) {
  switch (name) {
    case "stir":
      return (
        <>
          <Path d="M16 3l-5 14" {...s} />
          <Path d="M5 13c0 2.5 14 2.5 14 0" {...s} />
          <Path d="M7 18c2 1.8 8 1.8 10 0" {...s} />
        </>
      );
    case "shake":
      return (
        <>
          <Path d="M8 8l7-3 3.5 9-7 3z" {...s} />
          <Path d="M10 4.5l3-1.3" {...s} />
          <Path d="M4.5 10.5c-.8 1.5-.8 3.2 0 4.7" {...s} />
          <Path d="M19.5 7.5c.8 1.5.8 3.2 0 4.7" {...s} />
        </>
      );
    case "muddle":
      return (
        <>
          <Path d="M12 3v11M9.5 14h5" {...s} />
          <Path d="M6 17.5c1.8 2.2 10.2 2.2 12 0" {...s} />
          <Circle cx="9" cy="17.5" r="1.1" fill={color} />
          <Circle cx="15" cy="17.5" r="1.1" fill={color} />
        </>
      );
    case "lidFlat":
      return (
        <>
          <Path d="M4 12h16" {...s} />
          <Path d="M6 12l1.5-3.5h9L18 12" {...s} />
          <Line x1="12" y1="5" x2="12" y2="8.5" {...s} />
          <Path d="M6.5 16h11" {...s} />
        </>
      );
    case "lidCheese":
      return (
        <>
          <Path d="M4 14h16" {...s} />
          <Path d="M6 14a6 6 0 0 1 12 0" {...s} />
          <Path d="M10 7.5h4" {...s} />
          <Path d="M7 18h10" {...s} />
        </>
      );
    case "pad":
      return (
        <>
          <Rect x="4" y="6" width="16" height="12" rx="3" {...s} />
          <Circle cx="12" cy="12" r="3" {...s} />
        </>
      );
    case "box":
      return (
        <>
          <Rect x="5" y="10" width="14" height="9" rx="2" {...s} />
          <Path d="M4 10h16M8 10V7h8v3" {...s} />
        </>
      );
    case "trash":
      return (
        <>
          <Path d="M4 7h16M9 7V4h6v3" {...s} />
          <Path d="M6 7l1 13h10l1-13" {...s} />
          <Line x1="10" y1="11" x2="10" y2="16" {...s} />
          <Line x1="14" y1="11" x2="14" y2="16" {...s} />
        </>
      );
    case "card":
      return (
        <>
          <Rect x="5" y="4" width="14" height="16" rx="2" {...s} />
          <Path d="M8.5 9h7M8.5 13h7M8.5 17h4" {...s} />
        </>
      );
    case "pause":
      return (
        <>
          <Line x1="9" y1="5" x2="9" y2="19" {...s} />
          <Line x1="15" y1="5" x2="15" y2="19" {...s} />
        </>
      );
    case "turn":
      return (
        <>
          <Path d="M19 12a7 7 0 1 1-2.1-5L19 9" {...s} />
          <Path d="M19 4v5h-5" {...s} />
        </>
      );
    case "tools":
      return (
        <Path
          d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-4.8 4.8a1.5 1.5 0 0 0 2.1 2.1l4.8-4.8a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.1-2.1z"
          {...s}
        />
      );
  }
}
