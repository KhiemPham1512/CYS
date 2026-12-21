// Bốn khu quầy của màn chơi: vẽ trạm (hình của art/), chạm trạm → bảng chọn nguyên liệu + nhập lượng theo độ khó,
// gửi action vào ly đang chọn. Độ khó có manualDoors: chạm trạm đóng thì mở cửa, phải tự đóng (nút trong bảng).
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import {
  INGREDIENTS,
  type IngredientId,
  type StationId,
  type ZoneId,
} from "../../../recipes/ingredients";
import { IngredientIcon, StationArt, ZoneBackdrop } from "../../art";
import type { DoorId, GameState } from "../../engine/types";
import type { ZoneProps } from "../types";
import { isOpen } from "./DoorControl";
import { HoldButton } from "./HoldButton";
import { ItemSheet, quickAdd, type Panel } from "./ItemSheet";
import {
  amountLabel,
  itemsAt,
  selectedCup,
  slotItems,
  STATION_DOORS,
} from "./logic";
import { zs } from "./styles";

const STATION_NAME: Partial<Record<StationId, string>> = {
  tu_lanh: "Tủ lạnh",
  tu_dong: "Tủ đông",
  ngan_sot: "Ngăn sốt",
  thung_da: "Ngăn đá",
  tu_tra: "Tủ trà",
  may_ep: "Máy ép",
};

type Open = (p: Panel & { key: string }) => void;

/** Nền khu + bảng nổi + dòng báo khi chưa có ly. */
function ZoneFrame({
  zone,
  p,
  panel,
  setPanel,
  children,
}: {
  zone: ZoneId;
  p: ZoneProps;
  panel: (Panel & { key: string }) | null;
  setPanel: (x: (Panel & { key: string }) | null) => void;
  children: ReactNode;
}) {
  return (
    <View style={{ width: p.width, height: p.height, overflow: "hidden" }}>
      <View style={{ position: "absolute" }} pointerEvents="none">
        <ZoneBackdrop zone={zone} width={p.width} height={p.height} />
      </View>
      <View
        style={{
          flex: 1,
          padding: 8,
          paddingTop: 36,
          justifyContent: "flex-end",
          gap: 8,
        }}
      >
        {children}
      </View>
      {!selectedCup(p.state) && (
        <View style={zs.banner} pointerEvents="none">
          <Text style={zs.ink}>Chưa có ly đang làm</Text>
        </View>
      )}
      {panel && (
        <ItemSheet
          key={panel.key}
          state={p.state}
          dispatch={p.dispatch}
          panel={panel}
          onClose={() => setPanel(null)}
        />
      )}
    </View>
  );
}

function usePanel() {
  return useState<(Panel & { key: string }) | null>(null);
}

/** Một trạm có cửa/ngăn: chạm để mở bảng nguyên liệu (Khó: cửa đang đóng thì mở cửa luôn). */
function StationCard({
  p,
  station,
  size,
  activeKey,
  open,
  items = itemsAt(station),
}: {
  p: ZoneProps;
  station: StationId;
  size: number;
  activeKey?: string;
  open: Open;
  items?: IngredientId[];
}) {
  const door = STATION_DOORS[station];
  const manual = p.state.config.manualDoors;
  const name = STATION_NAME[station] ?? station;
  const artOpen =
    manual && door ? isOpen(p.state, door) : activeKey === station;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => {
        if (manual && door && !isOpen(p.state, door))
          p.dispatch({ type: "door", door, open: true });
        open({ key: station, title: name, items, door });
      }}
      style={{ alignItems: "center", gap: 2 }}
    >
      <StationArt station={station} open={artOpen} width={size} height={size} />
      <View style={zs.tag}>
        <Text style={zs.tagText}>{name}</Text>
      </View>
    </Pressable>
  );
}

export const ColdZone = (p: ZoneProps) => {
  const [panel, setPanel] = usePanel();
  const big = Math.min(p.width * 0.55, p.height - 70);
  const small = Math.min(p.width * 0.38, big * 0.75);
  return (
    <ZoneFrame zone="lanh" p={p} panel={panel} setPanel={setPanel}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-around",
        }}
      >
        <StationCard
          p={p}
          station="tu_lanh"
          size={big}
          activeKey={panel?.key}
          open={setPanel}
        />
        <StationCard
          p={p}
          station="tu_dong"
          size={small}
          activeKey={panel?.key}
          open={setPanel}
        />
      </View>
    </ZoneFrame>
  );
};

/** 9 khay có nắp theo vị trí của Chi nhánh; chạm một khay để múc (Khó: nắp đóng thì mở nắp). */
function ToppingTrays({
  p,
  size,
  activeKey,
  open,
}: {
  p: ZoneProps;
  size: number;
  activeKey?: string;
  open: Open;
}) {
  const manual = p.state.config.manualDoors;
  const lid = (i: number): DoorId => `nap_khay_${i}`;
  const openSlots = p.toppingLayout
    .map((_, i) => i)
    .filter((i) =>
      manual ? isOpen(p.state, lid(i)) : activeKey === `khay${i}`
    );
  const cell = (28 / 100) * size;
  return (
    <View style={{ alignItems: "center", gap: 2 }}>
      <View style={{ width: size, height: size }}>
        <StationArt
          station="khay_topping"
          width={size}
          height={size}
          layout={p.toppingLayout}
          openSlots={openSlots}
        />
        {p.toppingLayout.map((tray, i) => {
          const name = INGREDIENTS[tray].name;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Khay ${name}`}
              onPress={() => {
                if (manual && !isOpen(p.state, lid(i)))
                  p.dispatch({ type: "door", door: lid(i), open: true });
                open({
                  key: `khay${i}`,
                  title: name,
                  items: slotItems(tray),
                  door: lid(i),
                });
              }}
              style={{
                position: "absolute",
                left: ((6 + (i % 3) * 31) / 100) * size,
                top: ((6 + Math.floor(i / 3) * 31) / 100) * size,
                width: Math.max(cell, 44),
                height: Math.max(cell, 44),
                borderRadius: 4,
                borderWidth: openSlots.includes(i) ? 2 : 0,
                borderColor: "#FFFFFF",
              }}
            />
          );
        })}
      </View>
      <View style={zs.tag}>
        <Text style={zs.tagText}>Khay topping</Text>
      </View>
    </View>
  );
}

function ToolButton({
  label,
  a11y,
  onPress,
  icon,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
  icon?: IngredientId;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={[zs.secondary, { flexDirection: "row", gap: 4 }]}
    >
      {icon && <IngredientIcon id={icon} size={24} />}
      <Text style={zs.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export const IceCounterZone = (p: ZoneProps) => {
  const [panel, setPanel] = usePanel();
  const trays = Math.max(
    132,
    Math.min(p.width * 0.56, p.height - 36 - 16 - 120)
  );
  const side = Math.min(p.width * 0.34, (trays - 40) / 2);
  const quick = (item: IngredientId) => {
    const a = quickAdd(p.state, item);
    if (a) p.dispatch(a);
  };
  return (
    <ZoneFrame zone="da" p={p} panel={panel} setPanel={setPanel}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-around",
        }}
      >
        <ToppingTrays
          p={p}
          size={trays}
          activeKey={panel?.key}
          open={setPanel}
        />
        <View style={{ gap: 6 }}>
          <StationCard
            p={p}
            station="ngan_sot"
            size={side}
            activeKey={panel?.key}
            open={setPanel}
          />
          <StationCard
            p={p}
            station="thung_da"
            size={side}
            activeKey={panel?.key}
            open={setPanel}
          />
        </View>
      </View>
      {/* Kệ dụng cụ: sốt socola, tấm lót, hộp riêng, nắp, chày, muỗng khuấy */}
      <View style={[zs.row, { justifyContent: "center" }]}>
        <ToolButton
          label="Socola"
          a11y={INGREDIENTS.sot_socola.name}
          icon="sot_socola"
          onPress={() =>
            setPanel({
              key: "socola",
              title: INGREDIENTS.sot_socola.name,
              items: ["sot_socola"],
            })
          }
        />
        <ToolButton
          label="Tấm lót"
          a11y={INGREDIENTS.tam_lot.name}
          icon="tam_lot"
          onPress={() => quick("tam_lot")}
        />
        <ToolButton
          label="Hộp riêng"
          a11y={INGREDIENTS.hop_topping.name}
          icon="hop_topping"
          onPress={() => quick("hop_topping")}
        />
        <ToolButton
          label="Nắp bằng"
          a11y="Đậy nắp bằng, dán băng keo"
          onPress={() => p.dispatch({ type: "lid", lid: "bang" })}
        />
        <ToolButton
          label="Nắp cheese"
          a11y="Đậy nắp kem cheese, dán băng keo"
          onPress={() => p.dispatch({ type: "lid", lid: "cheese" })}
        />
        <HoldButton
          label="Dầm"
          a11y="Dầm bằng chày"
          onDone={() => p.dispatch({ type: "muddle" })}
        />
        <HoldButton
          label="Khuấy"
          a11y="Khuấy ly"
          onDone={() => p.dispatch({ type: "stir", into: "cup" })}
        />
      </View>
    </ZoneFrame>
  );
};

/** Những gì đang trong ca trà của ly đang chọn. */
function pitcherText(s: GameState): string {
  const cup = selectedCup(s);
  if (!cup || cup.pitcher.length === 0) return "Ca trà trống";
  return cup.pitcher
    .filter((x) => x.item)
    .map(
      (x) =>
        `${INGREDIENTS[x.item!].name}${x.amount ? ` ${amountLabel(x.amount)}` : ""}`
    )
    .join(", ");
}

export const TeaZone = (p: ZoneProps) => {
  const [panel, setPanel] = usePanel();
  const big = Math.min(p.width * 0.52, p.height - 70);
  const press = Math.min(p.width * 0.3, big * 0.55);
  return (
    <ZoneFrame zone="tra" p={p} panel={panel} setPanel={setPanel}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-around",
          gap: 8,
        }}
      >
        <StationCard
          p={p}
          station="tu_tra"
          size={big}
          activeKey={panel?.key}
          open={setPanel}
        />
        <View style={{ flex: 1, gap: 6, maxWidth: 170 }}>
          <View style={[zs.tag, { alignSelf: "stretch", padding: 6, gap: 6 }]}>
            <Text style={zs.tagText}>{pitcherText(p.state)}</Text>
            <HoldButton
              label="Khuấy ca"
              a11y="Khuấy đều ca trà"
              onDone={() => p.dispatch({ type: "stir", into: "pitcher" })}
            />
            <ToolButton
              label="Đổ vào ly"
              a11y="Đổ ca trà vào ly"
              onPress={() => p.dispatch({ type: "transfer" })}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ép ly bằng máy ép"
            onPress={() => p.dispatch({ type: "seal" })}
            style={{ alignItems: "center", gap: 2 }}
          >
            <StationArt station="may_ep" width={press} height={press} />
            <View style={zs.tag}>
              <Text style={zs.tagText}>Máy ép</Text>
            </View>
          </Pressable>
          <HoldButton
            label="Lắc"
            a11y="Lắc đều ly"
            onDone={() => p.dispatch({ type: "shake" })}
          />
        </View>
      </View>
    </ZoneFrame>
  );
};

export const PearlTable = (p: ZoneProps) => {
  const [panel, setPanel] = usePanel();
  const art = Math.min(p.width - 16, p.height - 36 - 16 - 70);
  const items = itemsAt("ban_tran_chau");
  return (
    <ZoneFrame zone="tranchau" p={p} panel={panel} setPanel={setPanel}>
      <View style={{ alignItems: "center" }}>
        <StationArt
          station="ban_tran_chau"
          open
          width={art}
          height={art * 0.6}
        />
      </View>
      <View style={[zs.row, { justifyContent: "center" }]}>
        {items.map((id) => (
          <ToolButton
            key={id}
            label={INGREDIENTS[id].name}
            a11y={INGREDIENTS[id].name}
            icon={id}
            onPress={() =>
              setPanel({ key: id, title: INGREDIENTS[id].name, items: [id] })
            }
          />
        ))}
      </View>
    </ZoneFrame>
  );
};
