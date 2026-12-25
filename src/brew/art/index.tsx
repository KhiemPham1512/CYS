// Hình của quầy và nguyên liệu: SVG tự vẽ (không ảnh ngoài), nhẹ cho Android 9. Màu nguyên liệu ở palette.ts,
// các lớp trong ly tính ở cupLayers.ts.
import { memo, type ReactNode } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Pattern,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import {
  INGREDIENTS,
  type IngredientId,
  type StationId,
  type ZoneId,
} from "../../recipes/ingredients";
import { useTheme } from "../../theme/ThemeContext";
import type { Cup } from "../engine/types";
import { cupLayers, mixColors } from "./cupLayers";
import { INGREDIENT_COLOR, TOPPING_PIECE, type Piece } from "./palette";

const STEEL = "#C7CFD7";
const STEEL_D = "#97A3AF";
const STEEL_L = "#E9EEF2";
const OUT = "#5E6B78";
const GLASS = "#CFEAF5";
const ICE = "#E8F6FD";
const ICE_LINE = "#8FC3DD";

const shade = (c: string) =>
  mixColors([
    { color: c, ml: 3 },
    { color: "#000000", ml: 1 },
  ]);
const colorOf = (id: IngredientId) => INGREDIENT_COLOR[id];

/** Các miếng topping rải đều trong một ô (vị trí cố định, không ngẫu nhiên để khỏi nháy khi vẽ lại). */
function Pieces({
  piece,
  color,
  x,
  y,
  w,
  h,
  n = 6,
}: {
  piece: Piece;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  n?: number;
}) {
  const line = shade(color);
  if (piece === "paste")
    return (
      <Rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={Math.min(w, h) / 3}
        fill={color}
        stroke={line}
        strokeWidth={0.8}
      />
    );
  const count = piece === "tiny" ? n * 3 : n;
  const cols = Math.max(2, Math.round(Math.sqrt((count * w) / Math.max(h, 1))));
  const rows = Math.ceil(count / cols);
  const cw = w / cols;
  const rh = h / rows;
  const r = Math.min(cw, rh) * 0.42;
  const out: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const jx = (((i * 53) % 17) / 17 - 0.5) * cw * 0.3;
    const jy = (((i * 31) % 13) / 13 - 0.5) * rh * 0.3;
    const cx = x + cw * ((i % cols) + 0.5) + jx;
    const cy = y + rh * (Math.floor(i / cols) + 0.5) + jy;
    const rot = (i * 47) % 60;
    if (piece === "pearl" || piece === "tiny")
      out.push(
        <Circle
          key={i}
          cx={cx}
          cy={cy}
          r={piece === "tiny" ? r * 0.35 : r}
          fill={color}
          stroke={line}
          strokeWidth={0.6}
        />
      );
    else if (piece === "slice")
      out.push(
        <Ellipse
          key={i}
          cx={cx}
          cy={cy}
          rx={r}
          ry={r * 0.5}
          fill={color}
          stroke={line}
          strokeWidth={0.6}
          transform={`rotate(${rot} ${cx} ${cy})`}
        />
      );
    else
      out.push(
        <Rect
          key={i}
          x={cx - r * 0.8}
          y={cy - r * 0.8}
          width={r * 1.6}
          height={r * 1.6}
          rx={piece === "jelly" ? r * 0.6 : r * 0.2}
          fill={color}
          stroke={line}
          strokeWidth={0.6}
          opacity={0.92}
          transform={`rotate(${rot} ${cx} ${cy})`}
        />
      );
  }
  return <G>{out}</G>;
}

function Bottle({
  x,
  y,
  s,
  color,
}: {
  x: number;
  y: number;
  s: number;
  color: string;
}) {
  // chai nhỏ cao 2s, rộng s (dùng trong tủ)
  return (
    <G>
      <Rect x={x + s * 0.3} y={y} width={s * 0.4} height={s * 0.3} fill={OUT} />
      <Rect
        x={x}
        y={y + s * 0.3}
        width={s}
        height={s * 1.7}
        rx={s * 0.25}
        fill={color}
        stroke={shade(color)}
        strokeWidth={0.8}
      />
    </G>
  );
}

function Jug({
  x,
  y,
  w,
  h,
  color,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}) {
  // bình trà có vòi
  return (
    <G>
      <Rect
        x={x + w * 0.15}
        y={y}
        width={w * 0.7}
        height={h * 0.12}
        rx={1}
        fill={STEEL_D}
      />
      <Rect
        x={x}
        y={y + h * 0.1}
        width={w}
        height={h * 0.8}
        rx={w * 0.15}
        fill="#F2F8FB"
        stroke={OUT}
        strokeWidth={0.8}
      />
      <Rect
        x={x + w * 0.1}
        y={y + h * 0.35}
        width={w * 0.8}
        height={h * 0.5}
        rx={w * 0.08}
        fill={color}
      />
      <Rect
        x={x + w * 0.35}
        y={y + h * 0.9}
        width={w * 0.3}
        height={h * 0.1}
        fill={OUT}
      />
    </G>
  );
}

function iconBody(id: IngredientId): ReactNode {
  const ing = INGREDIENTS[id];
  const c = colorOf(id);
  const line = shade(c);
  switch (ing.kind) {
    case "tea":
      return (
        <G>
          <Jug x={10} y={6} w={28} h={38} color={c} />
          {id.endsWith("_khong") && (
            <G>
              <Circle
                cx={36}
                cy={12}
                r={8}
                fill="#FFFFFF"
                stroke={OUT}
                strokeWidth={1.2}
              />
              <SvgText
                x={36}
                y={15.5}
                fontSize={10}
                fontWeight="bold"
                fill={OUT}
                textAnchor="middle"
              >
                0
              </SvgText>
            </G>
          )}
        </G>
      );
    case "sauce":
      return (
        <G>
          <Path d="M21 4 L27 4 L26 11 L22 11 Z" fill={OUT} />
          <Rect x={16} y={10} width={16} height={7} rx={2} fill={line} />
          <Rect
            x={12}
            y={16}
            width={24}
            height={28}
            rx={7}
            fill={c}
            stroke={line}
            strokeWidth={1.5}
          />
          <Rect
            x={16}
            y={24}
            width={16}
            height={10}
            rx={1.5}
            fill="#FFFFFF"
            opacity={0.85}
          />
        </G>
      );
    case "milk":
      return (
        <G>
          <Path
            d="M13 14 L24 5 L35 14 Z"
            fill={STEEL_D}
            stroke={OUT}
            strokeWidth={1}
          />
          <Rect
            x={13}
            y={14}
            width={22}
            height={30}
            fill={c}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect x={13} y={25} width={22} height={10} fill="#6FA8DC" />
        </G>
      );
    case "coffee":
    case "juice":
    case "water":
      return (
        <G>
          <Rect
            x={19}
            y={3}
            width={10}
            height={6}
            rx={1.5}
            fill={ing.kind === "water" ? "#4A90C8" : line}
          />
          <Path
            d="M20 9 L28 9 L28 13 Q36 16 36 24 L36 41 Q36 45 32 45 L16 45 Q12 45 12 41 L12 24 Q12 16 20 13 Z"
            fill="#F4FAFD"
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Path
            d="M13 24 L35 24 L35 41 Q35 44 32 44 L16 44 Q13 44 13 41 Z"
            fill={c}
          />
        </G>
      );
    case "topping":
      return (
        <G>
          <Pieces
            piece={TOPPING_PIECE[id] ?? "paste"}
            color={c}
            x={9}
            y={13}
            w={30}
            h={15}
            n={7}
          />
          <Path
            d="M5 24 L43 24 Q41 43 24 43 Q7 43 5 24 Z"
            fill="#E7ECF0"
            stroke={OUT}
            strokeWidth={1.2}
          />
        </G>
      );
    case "ice":
      return (
        <G>
          {[
            [8, 22, -12],
            [24, 24, 10],
            [15, 8, 4],
          ].map(([x, y, r]) => (
            <Rect
              key={`${x}`}
              x={x}
              y={y}
              width={16}
              height={16}
              rx={3}
              fill={ICE}
              stroke={ICE_LINE}
              strokeWidth={1.5}
              transform={`rotate(${r} ${x + 8} ${y + 8})`}
            />
          ))}
        </G>
      );
    case "extra":
      if (id === "lat_chanh")
        return (
          <G>
            <Circle
              cx={24}
              cy={24}
              r={18}
              fill={c}
              stroke="#A9A22A"
              strokeWidth={2}
            />
            <Circle cx={24} cy={24} r={14} fill="#F6F2A4" />
            {[0, 60, 120].map((a) => (
              <Line
                key={a}
                x1={24 + 14 * Math.cos((a * Math.PI) / 180)}
                y1={24 + 14 * Math.sin((a * Math.PI) / 180)}
                x2={24 - 14 * Math.cos((a * Math.PI) / 180)}
                y2={24 - 14 * Math.sin((a * Math.PI) / 180)}
                stroke="#D9D267"
                strokeWidth={1.5}
              />
            ))}
          </G>
        );
      return (
        <G>
          <Path
            d="M13 28 L35 28 L32 44 L16 44 Z"
            fill={STEEL_L}
            stroke={OUT}
            strokeWidth={1.2}
          />
          {id === "kem_cheese" ? (
            <Path
              d="M10 29 Q10 20 17 20 Q19 12 26 14 Q33 11 35 19 Q40 21 38 29 Z"
              fill={c}
              stroke="#D9C58F"
              strokeWidth={1.5}
            />
          ) : (
            <Circle
              cx={24}
              cy={20}
              r={12}
              fill={c}
              stroke="#D9C58F"
              strokeWidth={1.5}
            />
          )}
        </G>
      );
    case "tool":
      if (id === "tam_lot")
        return (
          <G>
            <Ellipse
              cx={24}
              cy={26}
              rx={20}
              ry={9}
              fill="#FFFFFF"
              stroke={OUT}
              strokeWidth={1.2}
            />
            {[14, 24, 34].map((x) => (
              <Ellipse
                key={x}
                cx={x}
                cy={26}
                rx={2.5}
                ry={1.4}
                fill={STEEL_D}
              />
            ))}
          </G>
        );
      return (
        <G>
          <Rect
            x={8}
            y={18}
            width={32}
            height={22}
            rx={3}
            fill={c}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect
            x={6}
            y={13}
            width={36}
            height={7}
            rx={2}
            fill="#FFFFFF"
            stroke={OUT}
            strokeWidth={1.2}
          />
        </G>
      );
  }
}

export const IngredientIcon = memo(function IngredientIcon({
  id,
  size = 40,
}: {
  id: IngredientId;
  size?: number;
}) {
  return (
    <View
      role="img"
      aria-label={INGREDIENTS[id].name}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 48 48">
        {iconBody(id)}
      </Svg>
    </View>
  );
});

// Ly PP trong khung 100×150: miệng y=TOP, đáy y=BOT, vạch "đầy ly" ở FULL_Y.
const TOP = 30;
const BOT = 146;
const FULL_Y = 38;
const RIM_L = 8;
const BASE_L = 20;
const xl = (y: number) => BASE_L + ((RIM_L - BASE_L) * (BOT - y)) / (BOT - TOP);
const xr = (y: number) => 100 - xl(y);
/** Khoảng cách (px) từ đỉnh khung CupArt rộng `width` tới vạch `ml`. */
export const cupArtY = (ml: number, fullMl: number, width: number) =>
  ((BOT - 2 - (ml / fullMl) * (BOT - 2 - FULL_Y)) * width) / 100;
/** Dải hình thang của ly giữa đáy dải yLow (lớn hơn) và đỉnh dải yHigh. */
const band = (yLow: number, yHigh: number) =>
  `${xl(yLow)},${yLow} ${xr(yLow)},${yLow} ${xr(yHigh)},${yHigh} ${xl(yHigh)},${yHigh}`;

export const CupBand = memo(function CupBand({
  width,
  top,
  bottom,
  color,
}: {
  width: number;
  top: number;
  bottom: number;
  color: string;
}) {
  const [y0, y1] = [bottom, top].map((px) => (px * 100) / width);
  return (
    <Svg width={width} height={width * 1.5} viewBox="0 0 100 150">
      <Polygon points={band(y0, y1)} fill={color} />
      <Line
        x1={xl(y0)}
        y1={y0}
        x2={xl(y1)}
        y2={y1}
        stroke={OUT}
        strokeWidth={1.5}
      />
      <Line
        x1={xr(y0)}
        y1={y0}
        x2={xr(y1)}
        y2={y1}
        stroke={OUT}
        strokeWidth={1.5}
      />
    </Svg>
  );
});

/** Vẽ ly theo những gì đã làm (cup.done): đá, các lớp nước, topping, tem, nắp, đã ép. */
export const CupArt = memo(function CupArt({
  cup,
  width,
  targetMark,
}: {
  cup: Cup;
  width: number;
  /** Vạch đích (ml) hiện ở độ khó Vừa. */
  targetMark?: number;
}) {
  const { palette } = useTheme();
  const L = cupLayers(cup);
  const floor = BOT - 2;
  const y = (ml: number) => floor - (ml / L.fullMl) * (floor - FULL_Y);
  const parts: ReactNode[] = [];

  let acc = 0;
  L.liquids.forEach((l, i) => {
    const y0 = y(acc);
    acc += l.ml;
    parts.push(
      <Polygon
        key={`l${i}`}
        points={band(y0, y(acc))}
        fill={l.color}
        opacity={0.92}
      />
    );
  });
  const liquidTop = y(acc);

  let tAcc = 0;
  L.toppings.forEach((t, i) => {
    const y0 = y(tAcc);
    tAcc += Math.max(t.ml, 25);
    const y1 = y(tAcc);
    parts.push(
      <Pieces
        key={`t${i}`}
        piece={TOPPING_PIECE[t.item] ?? "paste"}
        color={colorOf(t.item)}
        x={xl(y0) + 3}
        y={y1}
        w={xr(y0) - xl(y0) - 6}
        h={y0 - y1}
        n={8}
      />
    );
  });

  if (L.iceMl > 0) {
    const iceTop = y(L.iceMl);
    const s = 13;
    let k = 0;
    for (let row = 0, cy = floor - s - 1; cy + s > iceTop; row++, cy -= s - 1) {
      for (
        let cx = xl(cy) + 3 + (row % 2) * 5;
        cx + s < xr(cy) - 2;
        cx += s + 2, k++
      ) {
        parts.push(
          <Rect
            key={`i${k}`}
            x={cx}
            y={cy}
            width={s}
            height={s}
            rx={2.5}
            fill="#FFFFFF"
            opacity={0.55}
            stroke={ICE_LINE}
            strokeWidth={0.8}
            transform={`rotate(${((k * 37) % 24) - 12} ${cx + s / 2} ${cy + s / 2})`}
          />
        );
      }
    }
  }

  L.extras.forEach((id, i) => {
    const c = colorOf(id);
    if (id === "kem_cheese")
      parts.push(
        <G key={`e${i}`}>
          <Polygon points={band(liquidTop, liquidTop - 9)} fill={c} />
          {[0.2, 0.4, 0.6, 0.8].map((f) => (
            <Circle
              key={f}
              cx={xl(liquidTop) + f * (xr(liquidTop) - xl(liquidTop))}
              cy={liquidTop - 9}
              r={5}
              fill={c}
            />
          ))}
        </G>
      );
    else if (id === "kem_vani")
      parts.push(
        <Circle
          key={`e${i}`}
          cx={50}
          cy={liquidTop - 8}
          r={11}
          fill={c}
          stroke="#D9C58F"
          strokeWidth={1}
        />
      );
    else if (id === "lat_chanh")
      parts.push(
        <G key={`e${i}`}>
          <Circle
            cx={xl(90) + 14}
            cy={90}
            r={11}
            fill={colorOf("lat_chanh")}
            stroke="#A9A22A"
            strokeWidth={1.5}
          />
          <Circle cx={xl(90) + 14} cy={90} r={8} fill="#F6F2A4" />
        </G>
      );
    else if (id === "tam_lot")
      parts.push(
        <Ellipse
          key={`e${i}`}
          cx={50}
          cy={liquidTop}
          rx={(xr(liquidTop) - xl(liquidTop)) / 2 - 2}
          ry={3}
          fill="#FFFFFF"
          stroke={OUT}
          strokeWidth={0.8}
        />
      );
    else if (id === "hop_topping")
      parts.push(
        <Rect
          key={`e${i}`}
          x={84}
          y={128}
          width={15}
          height={14}
          rx={2}
          fill={colorOf(id)}
          stroke={OUT}
          strokeWidth={1}
        />
      );
  });

  const marks: ReactNode[] = [];
  for (let ml = 100; ml < L.fullMl; ml += 100) {
    const my = y(ml);
    marks.push(
      <Line
        key={`m${ml}`}
        x1={xl(my)}
        y1={my}
        x2={xl(my) + (ml % 200 ? 4 : 7)}
        y2={my}
        stroke="#7D8B99"
        strokeWidth={0.9}
      />
    );
    if (ml % 200 === 0)
      marks.push(
        <SvgText
          key={`n${ml}`}
          x={xl(my) + 9}
          y={my + 2.5}
          fontSize={8}
          fill="#7D8B99"
        >
          {ml}
        </SvgText>
      );
  }
  marks.push(
    <Line
      key="full"
      x1={xl(FULL_Y)}
      y1={FULL_Y}
      x2={xl(FULL_Y) + 10}
      y2={FULL_Y}
      stroke="#7D8B99"
      strokeWidth={1.1}
    />
  );

  const ty = targetMark ? y(Math.min(targetMark, L.fullMl)) : 0;

  return (
    <Svg width={width} height={width * 1.5} viewBox="0 0 100 150">
      <Polygon points={band(BOT, TOP)} fill="#FFFFFF" opacity={0.5} />
      {parts}
      {marks}
      {targetMark ? (
        <G>
          <Line
            x1={xl(ty)}
            y1={ty}
            x2={xr(ty)}
            y2={ty}
            stroke={palette.accent}
            strokeWidth={2}
            strokeDasharray="5 3"
          />
          <Polygon
            points={`${xr(ty)},${ty} ${xr(ty) + 6},${ty - 4} ${xr(ty) + 6},${ty + 4}`}
            fill={palette.accent}
          />
        </G>
      ) : null}
      {/* tem dán bên hông */}
      <G transform="rotate(-4 66 96)">
        <Rect
          x={57}
          y={84}
          width={20}
          height={24}
          rx={1.5}
          fill="#FFFFFF"
          stroke={OUT}
          strokeWidth={0.8}
        />
        <SvgText
          x={67}
          y={96}
          fontSize={9}
          fontWeight="bold"
          fill={OUT}
          textAnchor="middle"
        >
          {cup.size}
        </SvgText>
        <Line
          x1={60}
          y1={101}
          x2={74}
          y2={101}
          stroke={STEEL_D}
          strokeWidth={1}
        />
        <Line
          x1={60}
          y1={104}
          x2={70}
          y2={104}
          stroke={STEEL_D}
          strokeWidth={1}
        />
      </G>
      <Polygon
        points={band(BOT, TOP)}
        fill="none"
        stroke="#9AA8B6"
        strokeWidth={1.6}
      />
      <Line
        x1={xl(TOP) + 6}
        y1={TOP + 8}
        x2={xl(BOT) + 4}
        y2={BOT - 10}
        stroke="#FFFFFF"
        strokeWidth={2}
        opacity={0.7}
      />
      <Rect
        x={RIM_L - 3}
        y={TOP - 3}
        width={100 - 2 * RIM_L + 6}
        height={4}
        rx={2}
        fill={STEEL_L}
        stroke="#9AA8B6"
        strokeWidth={0.8}
      />
      {L.sealed && (
        <Rect
          x={RIM_L - 2}
          y={TOP - 4}
          width={100 - 2 * RIM_L + 4}
          height={4}
          rx={1}
          fill="#8CC4EC"
          stroke="#4A90C8"
          strokeWidth={0.6}
        />
      )}
      {L.lid === "bang" && (
        <Rect
          x={RIM_L - 4}
          y={TOP - 9}
          width={100 - 2 * RIM_L + 8}
          height={7}
          rx={3}
          fill="#F4F8FB"
          stroke="#9AA8B6"
          strokeWidth={1}
          opacity={0.95}
        />
      )}
      {L.lid === "cheese" && (
        <G>
          <Path
            d={`M${RIM_L - 3} ${TOP - 1} Q50 ${TOP - 30} ${103 - RIM_L} ${TOP - 1} Z`}
            fill="#F4F8FB"
            opacity={0.85}
            stroke="#9AA8B6"
            strokeWidth={1}
          />
          <Ellipse cx={50} cy={TOP - 14} rx={7} ry={2.5} fill="#9AA8B6" />
        </G>
      )}
      {L.lid && (
        <G opacity={0.85}>
          <Line
            x1={RIM_L + 6}
            y1={TOP - 10}
            x2={92 - RIM_L}
            y2={TOP + 8}
            stroke="#F2C94C"
            strokeWidth={3}
          />
          <Line
            x1={92 - RIM_L}
            y1={TOP - 10}
            x2={RIM_L + 6}
            y2={TOP + 8}
            stroke="#F2C94C"
            strokeWidth={3}
          />
        </G>
      )}
    </Svg>
  );
});

/** Chồng ly PP rỗng (bấm để lấy ly đúng size). */
export const CupStackArt = memo(function CupStackArt({
  size,
  width,
}: {
  size: "M" | "L";
  width: number;
}) {
  const h = size === "L" ? 1 : 0.85;
  return (
    <Svg width={width} height={width * 1.5} viewBox="0 0 100 150">
      <G transform={`translate(0 ${150 * (1 - h)}) scale(1 ${h})`}>
        {[24, 16, 8, 0].map((dy) => (
          <G key={dy} transform={`translate(0 ${dy - 24})`}>
            <Polygon
              points={band(BOT, TOP)}
              fill="#FFFFFF"
              opacity={0.55}
              stroke="#9AA8B6"
              strokeWidth={1.4}
            />
            <Rect
              x={RIM_L - 3}
              y={TOP - 3}
              width={100 - 2 * RIM_L + 6}
              height={4}
              rx={2}
              fill={STEEL_L}
              stroke="#9AA8B6"
              strokeWidth={0.8}
            />
          </G>
        ))}
      </G>
      <SvgText
        x={50}
        y={120}
        fontSize={30}
        fontWeight="bold"
        fill={OUT}
        textAnchor="middle"
      >
        {size}
      </SvgText>
    </Svg>
  );
});

/** Máy in tem; printing = tem đang thò ra. */
export const LabelPrinterArt = memo(function LabelPrinterArt({
  width,
  height,
  printing = false,
}: {
  width: number;
  height: number;
  printing?: boolean;
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100">
      {printing && (
        <G>
          <Rect
            x={30}
            y={6}
            width={40}
            height={34}
            rx={2}
            fill="#FFFFFF"
            stroke={OUT}
            strokeWidth={1}
          />
          <Line
            x1={36}
            y1={16}
            x2={64}
            y2={16}
            stroke={STEEL_D}
            strokeWidth={2}
          />
          <Line
            x1={36}
            y1={23}
            x2={58}
            y2={23}
            stroke={STEEL_D}
            strokeWidth={2}
          />
          <Line
            x1={36}
            y1={30}
            x2={62}
            y2={30}
            stroke={STEEL_D}
            strokeWidth={2}
          />
        </G>
      )}
      <Rect
        x={10}
        y={34}
        width={80}
        height={52}
        rx={8}
        fill="#F2F4F6"
        stroke={OUT}
        strokeWidth={1.5}
      />
      <Rect x={26} y={34} width={48} height={5} rx={2} fill="#3E4A56" />
      <Circle cx={78} cy={74} r={4} fill={printing ? "#2E9E62" : STEEL_D} />
      <Rect x={20} y={70} width={30} height={6} rx={3} fill={STEEL} />
    </Svg>
  );
});

function stationBody(
  station: StationId,
  open: boolean,
  layout: IngredientId[],
  openSlots: number[]
): ReactNode {
  switch (station) {
    case "tu_lanh": {
      const rows: IngredientId[][] = [
        ["sua_tuoi", "nuoc_cam", "ca_phe", "chanh_day"],
        ["khoai_mon", "hat_sen", "mut_nho", "pudding_suong_sao"],
        ["pudding_pho_mai", "tep_cam", "cot_nho", "sua_dac"],
        ["kem_cheese", "lat_chanh"],
      ];
      return (
        <G>
          <Rect
            x={18}
            y={2}
            width={64}
            height={96}
            rx={4}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect
            x={22}
            y={8}
            width={56}
            height={84}
            rx={2}
            fill="#F7FBFD"
            stroke={STEEL_D}
            strokeWidth={1}
          />
          <G opacity={open ? 1 : 0.5}>
            {rows.map((row, r) =>
              row.map((id, i) => (
                <Bottle
                  key={id}
                  x={26 + i * 13}
                  y={11 + r * 21}
                  s={9}
                  color={colorOf(id)}
                />
              ))
            )}
          </G>
          {[30, 51, 72].map((sy) => (
            <Line
              key={sy}
              x1={22}
              y1={sy}
              x2={78}
              y2={sy}
              stroke={STEEL_D}
              strokeWidth={1.2}
            />
          ))}
          {open ? (
            <Polygon
              points="18,2 4,10 4,90 18,98"
              fill={GLASS}
              opacity={0.8}
              stroke={OUT}
              strokeWidth={1.2}
            />
          ) : (
            <G>
              <Rect
                x={22}
                y={8}
                width={56}
                height={84}
                rx={2}
                fill={GLASS}
                opacity={0.45}
              />
              <Rect x={72} y={38} width={3.5} height={24} rx={1.5} fill={OUT} />
            </G>
          )}
        </G>
      );
    }
    case "tu_dong":
      return (
        <G>
          {open && (
            <Polygon
              points="4,42 96,42 88,8 12,8"
              fill={GLASS}
              opacity={0.8}
              stroke={OUT}
              strokeWidth={1.2}
            />
          )}
          <Rect
            x={6}
            y={44}
            width={88}
            height={50}
            rx={4}
            fill={STEEL_L}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect x={10} y={52} width={80} height={5} fill={STEEL} />
          {open ? (
            <G>
              <Rect x={8} y={40} width={84} height={8} fill="#DDEFF7" />
              {[24, 50, 76].map((cx) => (
                <Ellipse
                  key={cx}
                  cx={cx}
                  cy={43}
                  rx={10}
                  ry={4}
                  fill={colorOf("kem_vani")}
                  stroke="#D9C58F"
                  strokeWidth={1}
                />
              ))}
            </G>
          ) : (
            <G>
              <Rect
                x={4}
                y={37}
                width={92}
                height={9}
                rx={3}
                fill={STEEL}
                stroke={OUT}
                strokeWidth={1.2}
              />
              <Rect x={40} y={46} width={20} height={3} rx={1.5} fill={OUT} />
            </G>
          )}
        </G>
      );
    case "ngan_sot": {
      const sauces: IngredientId[] = [
        "cot_chanh",
        "cot_oi",
        "nuoc_duong",
        "kem_beo",
      ];
      return (
        <G>
          <Rect
            x={4}
            y={20}
            width={92}
            height={64}
            rx={3}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect x={8} y={26} width={84} height={52} fill="#F3F7FA" />
          {sauces.map((id, i) => (
            <Bottle
              key={id}
              x={13 + i * 20}
              y={40}
              s={14}
              color={colorOf(id)}
            />
          ))}
          {[open ? 50 : 8, open ? 52 : 50].map((px, i) => (
            <Rect
              key={i}
              x={px}
              y={26}
              width={42}
              height={52}
              fill={GLASS}
              opacity={0.6}
              stroke={STEEL_D}
              strokeWidth={1}
            />
          ))}
          <Line x1={6} y1={25} x2={94} y2={25} stroke={OUT} strokeWidth={1.5} />
          <Line x1={6} y1={79} x2={94} y2={79} stroke={OUT} strokeWidth={1.5} />
        </G>
      );
    }
    case "khay_topping":
      return (
        <G>
          <Rect
            x={2}
            y={2}
            width={96}
            height={96}
            rx={4}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1.2}
          />
          {Array.from({ length: 9 }, (_, i) => {
            const x = 6 + (i % 3) * 31;
            const y = 6 + Math.floor(i / 3) * 31;
            const id = layout[i];
            const shown = open || openSlots.includes(i);
            return (
              <G key={i}>
                <Rect
                  x={x}
                  y={y}
                  width={28}
                  height={28}
                  rx={2}
                  fill={STEEL_L}
                  stroke={STEEL_D}
                  strokeWidth={1}
                />
                {id && shown && (
                  <Pieces
                    piece={TOPPING_PIECE[id] ?? "paste"}
                    color={colorOf(id)}
                    x={x + 3}
                    y={y + 3}
                    w={22}
                    h={22}
                    n={6}
                  />
                )}
                {!shown && (
                  <G>
                    <Rect
                      x={x + 1}
                      y={y + 1}
                      width={26}
                      height={26}
                      rx={2}
                      fill={STEEL}
                      stroke={OUT}
                      strokeWidth={0.8}
                    />
                    <Circle cx={x + 14} cy={y + 14} r={3} fill={OUT} />
                  </G>
                )}
              </G>
            );
          })}
        </G>
      );
    case "thung_da": {
      const cubes: ReactNode[] = [];
      for (let i = 0; i < 24; i++) {
        const x = 16 + (i % 6) * 12 + (Math.floor(i / 6) % 2) * 5;
        const y = 76 - Math.floor(i / 6) * 11;
        cubes.push(
          <Rect
            key={i}
            x={x}
            y={y}
            width={11}
            height={11}
            rx={2}
            fill={ICE}
            stroke={ICE_LINE}
            strokeWidth={0.8}
            transform={`rotate(${((i * 37) % 30) - 15} ${x + 5} ${y + 5})`}
          />
        );
      }
      return (
        <G>
          <Rect
            x={6}
            y={10}
            width={88}
            height={84}
            rx={4}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1.2}
          />
          {open ? (
            <G>
              <Rect x={12} y={16} width={76} height={72} fill="#EAF6FB" />
              {cubes}
              <Polygon
                points="12,88 88,88 96,99 4,99"
                fill={STEEL_L}
                stroke={OUT}
                strokeWidth={1}
              />
            </G>
          ) : (
            <G>
              <Rect
                x={12}
                y={16}
                width={76}
                height={72}
                rx={2}
                fill={STEEL_L}
                stroke={STEEL_D}
                strokeWidth={1}
              />
              <Rect x={38} y={22} width={24} height={4} rx={2} fill={OUT} />
            </G>
          )}
        </G>
      );
    }
    case "ke_dung_cu":
      return (
        <G>
          <Rect x={4} y={48} width={92} height={4} fill={STEEL_D} />
          <Rect x={4} y={94} width={92} height={4} fill={STEEL_D} />
          <Bottle x={8} y={14} s={14} color={colorOf("sot_socola")} />
          {[30, 44, 58].map((x, i) => (
            <G key={x}>
              <Rect
                x={x}
                y={34 - i * 3}
                width={10}
                height={14 + i * 3}
                rx={1.5}
                fill={STEEL_L}
                stroke={OUT}
                strokeWidth={0.8}
              />
              <Line
                x1={x + 2}
                y1={40}
                x2={x + 5}
                y2={40}
                stroke={OUT}
                strokeWidth={0.6}
              />
            </G>
          ))}
          <Circle
            cx={84}
            cy={38}
            r={9}
            fill="#F2C94C"
            stroke={OUT}
            strokeWidth={0.8}
          />
          <Circle cx={84} cy={38} r={4} fill={STEEL_L} />
          {[0, 4, 8, 12].map((d) => (
            <Ellipse
              key={d}
              cx={22}
              cy={90 - d}
              rx={14}
              ry={3}
              fill="#F4F8FB"
              stroke="#9AA8B6"
              strokeWidth={0.8}
            />
          ))}
          <Rect
            x={44}
            y={58}
            width={6}
            height={30}
            rx={3}
            fill="#B98A5E"
            transform="rotate(20 47 73)"
          />
          {[0, 3, 6].map((d) => (
            <Ellipse
              key={d}
              cx={76}
              cy={90 - d}
              rx={12}
              ry={2.5}
              fill="#FFFFFF"
              stroke={OUT}
              strokeWidth={0.6}
            />
          ))}
        </G>
      );
    case "tu_tra": {
      const teas = (Object.keys(INGREDIENTS) as IngredientId[]).filter(
        (id) => INGREDIENTS[id].station === "tu_tra"
      );
      return (
        <G>
          <Rect
            x={2}
            y={4}
            width={96}
            height={92}
            rx={4}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1.2}
          />
          <Rect x={6} y={8} width={88} height={84} fill="#F3F7FA" />
          <Line
            x1={6}
            y1={50}
            x2={94}
            y2={50}
            stroke={STEEL_D}
            strokeWidth={1.5}
          />
          {teas.map((id, i) => (
            <Jug
              key={id}
              x={9 + (i % 5) * 17}
              y={i < 5 ? 12 : 54}
              w={14}
              h={34}
              color={colorOf(id)}
            />
          ))}
          {!open && (
            <G>
              <Rect
                x={6}
                y={8}
                width={44}
                height={84}
                fill={GLASS}
                opacity={0.5}
                stroke={STEEL_D}
                strokeWidth={1}
              />
              <Rect
                x={50}
                y={8}
                width={44}
                height={84}
                fill={GLASS}
                opacity={0.5}
                stroke={STEEL_D}
                strokeWidth={1}
              />
              <Rect x={45} y={40} width={3} height={18} rx={1.5} fill={OUT} />
              <Rect x={52} y={40} width={3} height={18} rx={1.5} fill={OUT} />
            </G>
          )}
        </G>
      );
    }
    case "may_ep":
      return (
        <G>
          <Rect x={62} y={20} width={20} height={54} fill="#4C5966" />
          <Rect
            x={20}
            y={open ? 12 : 34}
            width={60}
            height={14}
            rx={3}
            fill="#5B6875"
            stroke="#2F3A44"
            strokeWidth={1}
          />
          <Line
            x1={82}
            y1={open ? 18 : 40}
            x2={96}
            y2={open ? 6 : 46}
            stroke="#2F3A44"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Rect x={12} y={70} width={76} height={24} rx={4} fill="#3E4A56" />
          <Ellipse cx={42} cy={70} rx={17} ry={4} fill={STEEL_D} />
          <Circle cx={74} cy={82} r={3.5} fill={open ? "#2E9E62" : "#F2C94C"} />
        </G>
      );
    case "ban_tran_chau": {
      const pots: IngredientId[] = ["tc_duong_den", "tc_ngu_sac", "banh_vuong"];
      return (
        <G>
          <Rect
            x={2}
            y={60}
            width={96}
            height={7}
            rx={2}
            fill={STEEL}
            stroke={OUT}
            strokeWidth={1}
          />
          <Rect x={8} y={67} width={5} height={31} fill={STEEL_D} />
          <Rect x={87} y={67} width={5} height={31} fill={STEEL_D} />
          {pots.map((id, i) => {
            const cx = 18 + i * 32;
            return (
              <G key={id}>
                <Pieces
                  piece={TOPPING_PIECE[id] ?? "paste"}
                  color={colorOf(id)}
                  x={cx - 11}
                  y={34}
                  w={22}
                  h={12}
                  n={6}
                />
                <Path
                  d={`M${cx - 14} 42 L${cx + 14} 42 L${cx + 11} 60 L${cx - 11} 60 Z`}
                  fill={STEEL_L}
                  stroke={OUT}
                  strokeWidth={1}
                />
              </G>
            );
          })}
          <Line x1={56} y1={20} x2={50} y2={44} stroke={OUT} strokeWidth={2} />
          <Ellipse cx={49} cy={46} rx={5} ry={3} fill={STEEL_D} />
        </G>
      );
    }
  }
}

/** Hình một trạm (tủ, ngăn, máy) ở trạng thái mở/đóng. */
export const StationArt = memo(function StationArt({
  station,
  open = false,
  width,
  height,
  layout = [],
  openSlots = [],
}: {
  station: StationId;
  open?: boolean;
  width: number;
  height: number;
  /** khay_topping: nguyên liệu 9 ô theo thứ tự (DEFAULT_TOPPING_LAYOUT hoặc của Chi nhánh). */
  layout?: IngredientId[];
  /** khay_topping: các ô đang mở nắp (khi `open` = false). */
  openSlots?: number[];
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100">
      {stationBody(station, open, layout, openSlots)}
    </Svg>
  );
});

/** Đồ treo tường riêng từng khu để nhận ra đang ở khu nào. */
function zoneDecor(zone: ZoneId, w: number, wallH: number): ReactNode {
  switch (zone) {
    case "lanh":
      return (
        <Rect
          x={w * 0.08}
          y={wallH * 0.4}
          width={16}
          height={22}
          rx={3}
          fill="#FFFFFF"
          stroke={STEEL_D}
        />
      );
    case "da":
      return (
        <Rect
          x={w * 0.1}
          y={wallH * 0.3}
          width={w * 0.8}
          height={4}
          rx={2}
          fill={STEEL_D}
        />
      );
    case "tra":
      return (
        <Rect
          x={w * 0.05}
          y={wallH * 0.18}
          width={w * 0.9}
          height={6}
          rx={1}
          fill={STEEL}
          stroke={OUT}
          strokeWidth={0.8}
        />
      );
    case "tranchau":
      return (
        <Rect
          x={w * 0.2}
          y={wallH * 0.12}
          width={w * 0.6}
          height={wallH * 0.3}
          rx={6}
          fill={STEEL_L}
          stroke={STEEL_D}
        />
      );
  }
}

/** Nền của một khu quầy: tường gạch xanh trắng, mặt quầy inox. */
export const ZoneBackdrop = memo(function ZoneBackdrop({
  zone,
  width,
  height,
}: {
  zone: ZoneId;
  width: number;
  height: number;
}) {
  const wallH = height * 0.55;
  const back = zone === "tranchau";
  return (
    <Svg width={width} height={height}>
      <Defs>
        <Pattern
          id="brew-tile"
          x={0}
          y={0}
          width={24}
          height={24}
          patternUnits="userSpaceOnUse"
        >
          <Rect width={24} height={24} fill="#FFFFFF" />
          <Rect
            x={0.5}
            y={0.5}
            width={23}
            height={23}
            fill="none"
            stroke="#D5DEE7"
            strokeWidth={1}
          />
        </Pattern>
        <Pattern
          id="brew-tile-blue"
          x={0}
          y={0}
          width={24}
          height={24}
          patternUnits="userSpaceOnUse"
        >
          <Rect width={24} height={24} fill="#3E86C6" />
          <Rect
            x={0.5}
            y={0.5}
            width={23}
            height={23}
            fill="none"
            stroke="#2C6DA6"
            strokeWidth={1}
          />
        </Pattern>
        <LinearGradient id="brew-steel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={STEEL_L} />
          <Stop offset="1" stopColor={STEEL} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={wallH} fill="url(#brew-tile)" />
      <Rect
        y={wallH - (back ? 72 : 48)}
        width={width}
        height={back ? 72 : 48}
        fill="url(#brew-tile-blue)"
      />
      {zoneDecor(zone, width, wallH)}
      <Rect
        y={wallH}
        width={width}
        height={height - wallH}
        fill="url(#brew-steel)"
      />
      <Rect
        y={wallH}
        width={width}
        height={8}
        fill="#F6F9FB"
        stroke={STEEL_D}
        strokeWidth={1}
      />
      {[1, 2].map((k) => (
        <Line
          key={k}
          x1={(width * k) / 3}
          y1={wallH + 8}
          x2={(width * k) / 3}
          y2={height}
          stroke={STEEL_D}
          strokeWidth={1}
        />
      ))}
    </Svg>
  );
});
