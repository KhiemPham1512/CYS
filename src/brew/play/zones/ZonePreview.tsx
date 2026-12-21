// Bản xem thử của phiên G13b (mở bằng ?brewdev=zones trên web khi phát triển). Phiên G13b sở hữu file này.
// Ván thật với món hư cấu: chọn độ khó, lấy ly cho đơn kế, thao tác ở 4 khu, xem action vừa gửi và bước kế.
import { useEffect, useReducer, useState } from "react";
import { View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import { DEFAULT_TOPPING_LAYOUT } from "../../../recipes/ingredients";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../../recipes/fixtures";
import { describeOptions, describeStep } from "../../../recipes/resolve";
import { CupArt } from "../../art";
import { DIFFICULTY } from "../../engine/config";
import { createGame, nextStep, reduce } from "../../engine/game";
import type { Difficulty, GameAction, GameState } from "../../engine/types";
import { ColdZone, IceCounterZone, PearlTable, TeaZone } from "./index";
import { zs } from "./styles";

const W = 360;
const H = 380;

function start(d: Difficulty): GameState {
  return createGame({
    // Khách không bỏ đi, ca không hết: để thử thao tác thoải mái.
    config: { ...DIFFICULTY[d], patienceMs: 1e9, shiftMs: 1e9 },
    recipes: FIXTURE_RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["meo_a"], special: [] },
    seed: 7,
  });
}

/** Bỏ ly đang làm, chờ khách kế, nhận đơn và lấy ly đúng size. */
function nextCup(s0: GameState): GameState {
  let s = s0;
  for (const k of s.cups) s = reduce(s, { type: "discard", cupId: k.id });
  for (
    let i = 0;
    i < 200 && !s.customers.some((x) => x.state === "ordering");
    i++
  )
    s = reduce(s, { type: "tick", ms: 100 });
  const x = s.customers.find((c) => c.state === "ordering");
  if (!x) return s;
  s = reduce(s, { type: "takeOrder", customerId: x.id });
  const o = s.orders.find((r) => r.id === x.orderId)!;
  return reduce(s, { type: "takeCup", size: o.options.size, orderId: o.id });
}

type Log = { state: GameState; log: string[] };
type Msg =
  { t: "act"; a: GameAction } | { t: "reset"; d: Difficulty } | { t: "next" };

function step(m: Log, msg: Msg): Log {
  if (msg.t === "reset") return { state: nextCup(start(msg.d)), log: [] };
  if (msg.t === "next") return { ...m, state: nextCup(m.state) };
  const state = reduce(m.state, msg.a);
  if (msg.a.type === "tick") return { ...m, state };
  const ev = state.events
    .filter((e) => e.type === "penalty" || e.type === "sfx")
    .map((e) => (e.type === "penalty" ? `trừ: ${e.reason}` : e.name))
    .join(", ");
  return {
    state,
    log: [`${JSON.stringify(msg.a)}  →  ${ev}`, ...m.log].slice(0, 8),
  };
}

export function ZonePreview() {
  const [d, setD] = useState<Difficulty>("de");
  const [m, send] = useReducer(step, undefined, () => ({
    state: nextCup(start("de")),
    log: [],
  }));
  useEffect(() => {
    const t = setInterval(
      () => send({ t: "act", a: { type: "tick", ms: 100 } }),
      100
    );
    return () => clearInterval(t);
  }, []);

  const s = m.state;
  const dispatch = (a: GameAction) => send({ t: "act", a });
  const cup = s.cups.find((k) => k.id === s.selectedCupId);
  const order = cup && s.orders.find((o) => o.id === cup.orderId);
  const recipe = order && FIXTURE_RECIPES.find((r) => r.id === order.recipeId);
  const ns = cup && nextStep(s, cup.id);
  const props = {
    state: s,
    dispatch,
    toppingLayout: s.toppingLayout ?? DEFAULT_TOPPING_LAYOUT,
    width: W,
    height: H,
  };

  return (
    <View style={{ padding: 12, gap: 12 }}>
      <View style={zs.row}>
        {(["de", "vua", "kho"] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ selected: d === k }}
            accessibilityLabel={`Độ khó ${k}`}
            onPress={() => {
              setD(k);
              send({ t: "reset", d: k });
            }}
            style={[zs.secondary, d === k && zs.on]}
          >
            <Text style={zs.secondaryText}>
              {k === "de" ? "Dễ" : k === "vua" ? "Vừa" : "Khó"}
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bỏ ly này, lấy ly cho đơn kế"
          onPress={() => send({ t: "next" })}
          style={zs.primary}
        >
          <Text style={zs.primaryText}>Ly kế</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        {cup && <CupArt cup={cup} width={80} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={zs.ink}>
            {recipe?.name ?? "Chưa có ly"}
            {order ? ` · ${describeOptions(order.options, recipe)}` : ""}
          </Text>
          <Text style={zs.ink}>
            Bước kế: {ns ? describeStep(ns, order?.options) : "xong"}
          </Text>
          <Text style={zs.muted}>
            Điểm {s.score} · lỗi {s.mistakes} · cửa mở:{" "}
            {Object.keys(s.openDoors).join(", ") || "không"}
          </Text>
          {m.log.map((l, i) => (
            <Text key={i} style={zs.muted} numberOfLines={2}>
              {l}
            </Text>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <ColdZone {...props} />
        <IceCounterZone {...props} />
        <TeaZone {...props} />
        <PearlTable {...props} />
      </View>
    </View>
  );
}
