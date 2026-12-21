// Bản xem thử của phiên G6 (mở bằng ?brewdev=art trên web khi phát triển): mọi hình của quầy, ly, nguyên liệu.
import { View } from "react-native";
import { Text } from "../../ui/Text";
import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  type IngredientId,
  type StationId,
  type ZoneId,
} from "../../recipes/ingredients";
import type { Cup, PerformedStep } from "../engine/types";
import {
  CupArt,
  CupStackArt,
  IngredientIcon,
  LabelPrinterArt,
  StationArt,
  ZoneBackdrop,
} from "./index";

const cup = (
  size: Cup["size"],
  done: Omit<PerformedStep, "at">[],
  sealed = false
): Cup => ({
  id: size + done.length,
  size,
  orderId: "o",
  done: done.map((s) => ({ ...s, at: 0 })),
  pitcher: [],
  sealed,
});

const CUPS: { title: string; cup: Cup; target?: number }[] = [
  { title: "Ly M rỗng", cup: cup("M", [{ kind: "cup" }]) },
  {
    title: "Topping + đá, vạch đích 450",
    cup: cup("M", [
      { kind: "cup" },
      { kind: "topping", item: "tc_duong_den", amount: { n: 2, unit: "va" } },
      { kind: "ice", amount: { mark: 450 } },
      { kind: "pour", item: "hong_tra_co", amount: { mark: 250 } },
    ]),
    target: 450,
  },
  {
    title: "Trà sữa đã lắc, ép",
    cup: cup(
      "M",
      [
        { kind: "cup" },
        { kind: "topping", item: "thach_q", amount: { n: 1, unit: "va" } },
        { kind: "pour", item: "kem_beo", amount: { n: 40, unit: "cc" } },
        { kind: "pour", item: "olong_co", amount: { mark: 400 } },
        { kind: "ice", amount: { mark: 650 } },
        { kind: "shake" },
      ],
      true
    ),
  },
  {
    title: "L kem cheese, nắp cheese",
    cup: cup("L", [
      { kind: "cup" },
      { kind: "pour", item: "tra_xanh_co", amount: { mark: 700 } },
      { kind: "ice", amount: { mark: 800 } },
      { kind: "add", item: "kem_cheese", amount: { n: 1, unit: "va" } },
      { kind: "lid", lid: "cheese" },
    ]),
  },
  {
    title: "L chanh, kem vani, nắp bằng",
    cup: cup("L", [
      { kind: "cup" },
      { kind: "pour", item: "cot_chanh", amount: { n: 50, unit: "cc" } },
      {
        kind: "pour",
        item: "nuoc_cam",
        amount: { mark: 600 },
        into: "pitcher",
      },
      { kind: "transfer" },
      { kind: "add", item: "lat_chanh", amount: { n: 1, unit: "lat" } },
      { kind: "add", item: "kem_vani", amount: { n: 1, unit: "vien" } },
      { kind: "add", item: "hop_topping", amount: { n: 1, unit: "tam" } },
      { kind: "lid", lid: "bang" },
    ]),
  },
];

const STATIONS: StationId[] = [
  "tu_lanh",
  "tu_dong",
  "ngan_sot",
  "khay_topping",
  "thung_da",
  "ke_dung_cu",
  "tu_tra",
  "may_ep",
  "ban_tran_chau",
];
const ZONES: ZoneId[] = ["lanh", "da", "tra", "tranchau"];

const row = { flexDirection: "row", flexWrap: "wrap", gap: 12 } as const;
const h = {
  fontSize: 18,
  fontWeight: "700",
  marginTop: 20,
  marginBottom: 8,
} as const;
const cap = { fontSize: 11, textAlign: "center" } as const;

export function ArtPreview() {
  return (
    <View style={{ padding: 16, backgroundColor: "#F5F8FC" }}>
      <Text style={h}>Nguyên liệu ({Object.keys(INGREDIENTS).length})</Text>
      <View style={row}>
        {(Object.keys(INGREDIENTS) as IngredientId[]).map((id) => (
          <View key={id} style={{ width: 84, alignItems: "center" }}>
            <IngredientIcon id={id} size={48} />
            <Text style={cap}>{INGREDIENTS[id].name}</Text>
          </View>
        ))}
      </View>

      <Text style={h}>Ly</Text>
      <View style={row}>
        {CUPS.map((c) => (
          <View key={c.title} style={{ width: 120, alignItems: "center" }}>
            <CupArt cup={c.cup} width={110} targetMark={c.target} />
            <Text style={cap}>{c.title}</Text>
          </View>
        ))}
        <View style={{ width: 120, alignItems: "center" }}>
          <CupStackArt size="M" width={80} />
          <Text style={cap}>Chồng ly M</Text>
        </View>
        <View style={{ width: 120, alignItems: "center" }}>
          <CupStackArt size="L" width={80} />
          <Text style={cap}>Chồng ly L</Text>
        </View>
        <View style={{ width: 120, alignItems: "center" }}>
          <LabelPrinterArt width={100} height={100} />
          <LabelPrinterArt width={100} height={100} printing />
          <Text style={cap}>Máy in tem (chờ / đang in)</Text>
        </View>
      </View>

      <Text style={h}>Trạm (đóng / mở)</Text>
      <View style={row}>
        {STATIONS.map((s) => (
          <View key={s} style={{ alignItems: "center" }}>
            <View style={{ flexDirection: "row", gap: 4 }}>
              <StationArt
                station={s}
                width={110}
                height={110}
                layout={DEFAULT_TOPPING_LAYOUT}
              />
              <StationArt
                station={s}
                open
                width={110}
                height={110}
                layout={DEFAULT_TOPPING_LAYOUT}
              />
            </View>
            <Text style={cap}>{s}</Text>
          </View>
        ))}
        <View style={{ alignItems: "center" }}>
          <StationArt
            station="khay_topping"
            width={110}
            height={110}
            layout={DEFAULT_TOPPING_LAYOUT}
            openSlots={[0, 4, 8]}
          />
          <Text style={cap}>khay_topping, mở ô 0/4/8</Text>
        </View>
      </View>

      <Text style={h}>Khu quầy</Text>
      <View style={row}>
        {ZONES.map((z) => (
          <View key={z} style={{ alignItems: "center" }}>
            <ZoneBackdrop zone={z} width={360} height={240} />
            <Text style={cap}>{z}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
