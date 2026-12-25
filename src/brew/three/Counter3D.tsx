// Màn quầy 3D: Canvas phủ kín (không nhận chạm), CaptureView raycast ở 3 khu mặt trước,
// PanResponder capture vuốt ngang đổi khu, và phủ giao diện 2D tạm cho bàn trân châu (chưa dựng 3D).
import { Canvas, useFrame, useThree } from "@react-three/fiber/native";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  PanResponder,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from "react-native";
import * as THREE from "three";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import {
  CUP_FULL_MARK,
  type GameAction,
  type GameState,
} from "../engine/types";
import { INGREDIENT_COLOR } from "../art/palette";
import { ActionBubble, BUBBLE_H, BUBBLE_W } from "../play/ActionBubble";
import { idleHint } from "../play/feed";
import { GAME, GAME_FONT } from "../play/gameTheme";
import { HandPitcher, type HandHandle } from "../play/HandPitcher";
import { IceGauge } from "../play/IceGauge";
import {
  dropTea,
  FILL_RATE,
  ICE_RATE,
  iceAdded,
  iceAmount,
  icePlan,
  iceStart,
  pendingAction,
  shownTarget,
  teaPlan,
} from "../play/pour";
import { SCOOP_H, SCOOP_W, ScoopPill } from "../play/ScoopPill";
import { useRise } from "../play/useRise";
import {
  CupDock,
  CupRack,
  DragCup,
  type FilledCups,
} from "../play/MeasuredCups";
import {
  bottleFor,
  measureRefusal,
  dropCup,
  type CupCc,
} from "../play/measure";
import type { ZoomItem } from "../play/zoom";
import { PearlTable } from "../play/zones";
import { ItemSheet, type Panel } from "../play/zones/ItemSheet";
import { pitcherText, scoopAction, scoopText } from "../play/zones/logic";
import { Cold3D } from "./Cold3D";
import { COLD_CUP_OFFSET_X } from "./cold";
import {
  benchLayout,
  COUNTER_Y,
  CUP_STAND_Z,
  cupHeight,
  type BenchLayout,
} from "./bench";
import { Cup3D } from "./Cup3D";
import { IceBench3D, PlaceholderZones } from "./IceBench3D";
import {
  isTargetOpen,
  pickAction,
  pickFromHits,
  targetItem,
  type PickTarget,
} from "./pick";
import {
  BENCH_ZONE,
  cameraFor,
  COLD_ZONE,
  isSwipe,
  isSwipeDown,
  isSwipeUp,
  isTap,
  nextZone,
  projectToScreen,
  TEA_ZONE,
  ZONE_X,
} from "./rig";
import { pitcherFill, TEA_CUP_OFFSET_X, TEA_CUP_Z, teaLayout } from "./tea";
import { Tea3D } from "./Tea3D";

// Ly đứng trước tủ đá (bên phải), không che lưới khay topping ở giữa.
const CUP_OFFSET_X = 0.7;

export type Counter3DProps = {
  state: GameState;
  dispatch: (a: GameAction) => void;
  toppingLayout: readonly IngredientId[];
  width: number;
  height: number;
  zone: number;
  back: boolean;
  onZone: (i: number) => void;
  onBack: (b: boolean) => void;
  onLine: (item: IngredientId) => void; // trà đong theo Vạch ly: mở màn rót
  filled: FilledCups;
  onMeasure: (item: IngredientId, size: CupCc) => void;
  onZoom: (item: ZoomItem) => void;
  onEmpty: (size: CupCc) => void;
  temOrderId?: string;
  glowSize?: Size;
  showFps?: boolean;
  overlay?: ReactNode;
};

type PickFn = (x: number, y: number) => PickTarget | undefined;
type OpenPanel = Panel & { key: string };
type LiftedItem = { item: IngredientId; x: number; y: number };
/** Khay/hộp topping đang múc và chỗ đặt nhãn số vá + nút ½. */
type Scooping = { item: IngredientId; left: number; top: number };
/** Một lần chạm: chạm/giữ/múc/kéo. `dx, dy` đổi tọa độ trang sang tọa độ trong cảnh. */
type Press = {
  phase:
    | "press"
    | "name"
    | "fill"
    | "ice"
    | "drag"
    | "mixPress"
    | "mixDrag"
    | "cupDrag";
  size?: CupCc;
  target?: PickTarget;
  x: number;
  y: number;
  dx: number;
  dy: number;
};

const PITCHER_AT: Partial<Record<number, BenchLayout["pitcher"]>> = {
  [BENCH_ZONE]: benchLayout().pitcher,
  [TEA_ZONE]: teaLayout().pitcher,
};
const CAM_LAMBDA = 6;
const TOAST_MS = 1_800;
const HOLD_NAME_MS = 250; // giữ lâu hơn chạm: hiện tên, hoặc múc khi đang cầm ca
const SLIDE_OFF_PX = 30; // trượt ngón khỏi thùng chừng này là chốt lượng
const EDGE_PX = 28;
const EDGE_MS = 350; // giữ ca ở mép màn chừng này thì sang khu bên cạnh
const ICE_GAUGE_W = 130;
const LIFT_MS = 1_000;
const LIFT_PILL_W = 168; // bề rộng ước chừng của tên dài nhất, để không tràn mép phải

/** Nắp khay và nắp thùng đá: mở suốt lúc làm một ly, khác cửa tủ khép khi rời khu. */
const isLidKey = (k: string) => k.startsWith("khay") || k === "thung_da";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(Math.max(min, max), value));
}

function CameraRig({
  zone,
  back,
  reduceMotion,
}: {
  zone: number;
  back: boolean;
  reduceMotion: boolean;
}) {
  const { camera, size } = useThree();
  const lookAtRef = useRef(new THREE.Vector3(0, 0.85, 0));
  const initialized = useRef(false);

  useFrame((_, dt) => {
    const aspect = size.width / Math.max(1, size.height);
    const pose = cameraFor(aspect, zone, back);
    const persp =
      camera instanceof THREE.PerspectiveCamera ? camera : undefined;

    if (!initialized.current || reduceMotion) {
      initialized.current = true;
      camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
      lookAtRef.current.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
      if (persp && persp.fov !== pose.fov) {
        persp.fov = pose.fov;
        persp.updateProjectionMatrix();
      }
      camera.lookAt(lookAtRef.current);
      return;
    }

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      pose.position[0],
      CAM_LAMBDA,
      dt
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      pose.position[1],
      CAM_LAMBDA,
      dt
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      pose.position[2],
      CAM_LAMBDA,
      dt
    );
    lookAtRef.current.x = THREE.MathUtils.damp(
      lookAtRef.current.x,
      pose.lookAt[0],
      CAM_LAMBDA,
      dt
    );
    lookAtRef.current.y = THREE.MathUtils.damp(
      lookAtRef.current.y,
      pose.lookAt[1],
      CAM_LAMBDA,
      dt
    );
    lookAtRef.current.z = THREE.MathUtils.damp(
      lookAtRef.current.z,
      pose.lookAt[2],
      CAM_LAMBDA,
      dt
    );

    // Khu lạnh dùng góc nhìn hẹp hơn: nội suy cả fov khi đổi khu.
    if (persp && Math.abs(persp.fov - pose.fov) > 0.01) {
      persp.fov = THREE.MathUtils.damp(persp.fov, pose.fov, CAM_LAMBDA, dt);
      persp.updateProjectionMatrix();
    }
    camera.lookAt(lookAtRef.current);
  });

  return null;
}

function PickBridge({
  onReady,
}: {
  onReady: (fn: PickFn | undefined) => void;
}) {
  const { camera, scene, size } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  useEffect(() => {
    onReady((x: number, y: number) => {
      if (size.width <= 0 || size.height <= 0) return undefined;
      ndc.set((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      return pickFromHits(hits.map((h) => h.object));
    });
    return () => onReady(undefined);
  }, [camera, scene, size, raycaster, ndc, onReady]);

  return null;
}

function Fps({ onFps }: { onFps: (n: number) => void }) {
  const acc = useRef({ n: 0, t: 0 });
  useFrame((_, dt) => {
    acc.current.n++;
    acc.current.t += dt;
    if (acc.current.t >= 1) {
      onFps(Math.round(acc.current.n / acc.current.t));
      acc.current = { n: 0, t: 0 };
    }
  });
  return null;
}

export function Counter3D({
  state,
  dispatch,
  toppingLayout,
  width,
  height,
  zone,
  back,
  onZone,
  onBack,
  onLine,
  filled,
  onMeasure,
  onZoom,
  onEmpty,
  temOrderId,
  glowSize,
  showFps = false,
  overlay,
}: Counter3DProps) {
  const reduceMotion = useReduceMotion();
  const [panel, setPanel] = useState<OpenPanel | null>(null);
  // Cửa, nắp mở cục bộ ở Dễ/Vừa; Khó theo openDoors của lõi.
  const [localOpen, setLocalOpen] = useState<Set<string>>(() => new Set());
  const [lifted, setLifted] = useState<LiftedItem | null>(null);
  const [toast, setToast] = useState<string>();
  const [hand, setHand] = useState<IngredientId>(); // ca riêng của loại trà đang cầm
  const [scooping, setScooping] = useState<Scooping>();
  const [icing, setIcing] = useState(false);
  const [dragging, setDragging] = useState<"tea" | "mix" | "cup">();
  const [held, setHeld] = useState<{ bottle?: IngredientId; cup?: CupCc }>();
  const [dragCup, setDragCup] = useState<CupCc>();
  const [shownCup, setShownCup] = useState<CupCc>();
  const cupRef = useRef<HandHandle>(null);
  const [fps, setFps] = useState(0);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const sceneAt = useRef({ x: 0, y: 0 }); // góc trái trên của cảnh trên màn

  const pickRef = useRef<PickFn | undefined>(undefined);
  const setPickFn = useCallback((fn: PickFn | undefined) => {
    pickRef.current = fn;
  }, []);

  const press = useRef<Press | null>(null);
  const handRef = useRef<HandHandle>(null);
  const mixRef = useRef<HandHandle>(null); // ca chung đang kéo (ca riêng có thể vẫn nằm chờ)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const edgeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const edgeUsed = useRef(false); // đã sang khu ở lần áp mép này, phải rời mép mới sang tiếp
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const liftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  // Đóng bảng nguyên liệu và khép cửa tủ (Dễ/Vừa) khi đổi khu hoặc quay lưng.
  useEffect(() => {
    setPanel(null);
    setScooping(undefined);
    setShownCup(undefined);
    setLocalOpen((prev) => new Set([...prev].filter(isLidKey)));
    if (liftTimer.current !== undefined) {
      clearTimeout(liftTimer.current);
      liftTimer.current = undefined;
    }
    setLifted(null);
  }, [zone, back]);

  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
      clearTimeout(holdTimer.current);
      clearTimeout(edgeTimer.current);
      if (liftTimer.current !== undefined) {
        clearTimeout(liftTimer.current);
      }
    },
    []
  );

  const showToast = useCallback((text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(undefined), TOAST_MS);
  }, []);

  const showLift = useCallback((item: IngredientId, x: number, y: number) => {
    setLifted({ item, x, y });
    if (liftTimer.current !== undefined) {
      clearTimeout(liftTimer.current);
    }
    liftTimer.current = setTimeout(() => {
      liftTimer.current = undefined;
      setLifted(null);
    }, LIFT_MS);
  }, []);

  const handlePick = (target: PickTarget, x: number, y: number) => {
    setShownCup(undefined);
    const res = pickAction(
      target,
      state,
      toppingLayout,
      temOrderId,
      localOpen,
      held?.cup
    );
    for (const a of res.actions) dispatch(a);
    const { toggle, openLocal, shut } = res;
    if (toggle || openLocal) {
      setLocalOpen((prev) => {
        const next = new Set(prev);
        const key = (toggle ?? openLocal)!;
        if (toggle && next.has(key)) next.delete(key);
        else {
          next.add(key);
          if (shut) next.delete(shut); // hai cánh kéo chung ray
        }
        return next;
      });
    }
    if (res.scoop) return scoopFrom(target, res.scoop, x, y);
    setScooping(undefined);
    if (res.ice)
      return showToast(
        hasCup ? "Nhấn giữ thùng để đá dâng trong ly" : "Chưa có ly để cho đá"
      );
    if (res.lift) showLift(res.lift, x, y);
    if (res.panel) setPanel(res.panel);
    if (res.needTem) showToast("Chọn tem trước");
    if (res.pitcher) showToast(pitcherText(state));
    if (res.tea) takeTea(res.tea);
    if (res.bottle) takeBottle(res.bottle);
    if (res.zoom) openZoom(res.zoom);
    if (res.rack) openRack();
  };

  const openRack = () => {
    if (!hasCup) return showToast("Chưa có ly để pha");
    setScooping(undefined);
    setHeld((prev) =>
      prev && !prev.cup ? undefined : { bottle: prev?.bottle }
    );
  };

  const openZoom = (item: ZoomItem) => {
    if (!hasCup) return showToast("Chưa có ly để cho vào");
    setHeld(undefined);
    onZoom(item);
  };

  const takeBottle = (item: IngredientId) => {
    if (!hasCup) return showToast("Chưa có ly để pha");
    if ((handRef.current?.ml() ?? 0) < 10) setHand(undefined);
    setScooping(undefined);
    if (held?.cup) return measure(item, held.cup);
    setHeld({ bottle: item });
  };

  const pickCup = (size: CupCc) => {
    if (held?.bottle) return measure(held.bottle, size);
    setHeld({ cup: size });
    showToast(`Cúp ${size}: chạm chai để đong`);
  };

  const measure = (item: IngredientId, size: CupCc) => {
    const refusal = measureRefusal(state, item, size, filled);
    if (refusal) {
      setHeld({ bottle: item });
      return showToast(refusal);
    }
    setHeld(undefined);
    onMeasure(item, size);
  };

  /** Nhãn khay nằm ở dải trống trên lưới khay (không che khay nào); món tủ lạnh thì ngay trên món. */
  const showScoop = (
    target: PickTarget,
    item: IngredientId,
    x: number,
    y: number
  ) => {
    let at = { x, y: y - 24 };
    if (target.kind === "tray") {
      const t = benchLayout().trays[target.index];
      const pose = cameraFor(width / Math.max(1, height), zone, back);
      at = projectToScreen([t.x, COUNTER_Y, -0.36], pose, width, height);
    }
    setScooping({
      item,
      left: clamp(at.x - SCOOP_W / 2, 4, width - SCOOP_W - 4),
      top: clamp(at.y - SCOOP_H - 6, 4, height - SCOOP_H - 4),
    });
  };

  /** Lần nhấn đầu mở nắp (hộp trong tủ lạnh: cầm lên), từ lần sau mỗi nhấn là một vá/miếng/lát. */
  const scoopFrom = (
    target: PickTarget,
    { item, ready }: { item: IngredientId; ready: boolean },
    x: number,
    y: number
  ) => {
    const again = scooping?.item === item;
    if (!again) showScoop(target, item, x, y);
    if (!ready && !(again && target.kind === "item")) return;
    if (!hasCup) return showToast("Chưa có ly để múc vào");
    dispatch(scoopAction(state, item));
  };

  const takeTea = (item: IngredientId) => {
    const plan = teaPlan(state, item);
    if (!plan) return showToast("Chưa có ly để pha");
    if (plan.mode === "line") {
      setHand(undefined);
      return onLine(item);
    }
    const how = `nhấn giữ ${item === "nuoc_loc" ? "bình" : "thùng"} để múc`;
    setHeld(undefined);
    setHand(item);
    showToast(`${INGREDIENTS[item].name}: ${how}`);
  };

  // Giữ tham chiếu mới nhất vì PanResponder chỉ tạo một lần khi gắn.
  const swipeRef = useRef({ zone, back, hasPanel: false, onZone, onBack });
  // Đang giữ, múc hoặc kéo ca thì ngón tay không được tính là vuốt đổi khu.
  const busy = () => press.current !== null && press.current.phase !== "press";
  swipeRef.current = { zone, back, hasPanel: panel !== null, onZone, onBack };
  // Kéo lên chỉ bắt ở mặt trước Bàn đá: khu khác còn bảng 2D cuộn dọc.
  const canTurnUp = (dx: number, dy: number) =>
    swipeRef.current.zone === BENCH_ZONE &&
    !swipeRef.current.back &&
    isSwipeUp(dx, dy);
  const canTurnDown = (dx: number, dy: number) =>
    swipeRef.current.back && isSwipeDown(dx, dy);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !busy() &&
        !swipeRef.current.hasPanel &&
        (isSwipe(g.dx, g.dy) || canTurnUp(g.dx, g.dy)),
      // Kéo xuống ở bàn trân châu bắt pha bubble: bảng 2D đang cuộn được ưu tiên.
      onMoveShouldSetPanResponder: (_, g) =>
        !busy() && !swipeRef.current.hasPanel && canTurnDown(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (canTurnUp(g.dx, g.dy)) swipeRef.current.onBack(true);
        else if (canTurnDown(g.dx, g.dy)) swipeRef.current.onBack(false);
        else if (isSwipe(g.dx, g.dy))
          swipeRef.current.onZone(nextZone(swipeRef.current.zone, g.dx));
      },
    })
  ).current;

  const canTap = !back && panel === null;
  const selectedCup = state.cups.find((c) => c.id === state.selectedCupId);
  // Ly và ca đi theo ly đang chọn.
  const cupX =
    (ZONE_X[zone] ?? 0) +
    (zone === COLD_ZONE
      ? COLD_CUP_OFFSET_X
      : zone === TEA_ZONE
        ? TEA_CUP_OFFSET_X
        : CUP_OFFSET_X);
  const cupZ = zone === TEA_ZONE ? TEA_CUP_Z : CUP_STAND_Z;
  const hasCup = selectedCup !== undefined && !selectedCup.sealed;
  const mix = pitcherFill(selectedCup?.pitcher ?? []);

  /** Miệng và đáy ly trên màn (camera đã đứng yên ở khu hiện tại). */
  const cupOnScreen = () => {
    const pose = cameraFor(width / Math.max(1, height), zone, back);
    const h = cupHeight(selectedCup?.size ?? "M");
    const at = (y: number) =>
      projectToScreen([cupX, y, cupZ], pose, width, height);
    return { top: at(COUNTER_Y + h), bottom: at(COUNTER_Y) };
  };
  const near = (
    x: number,
    y: number,
    { top, bottom }: ReturnType<typeof cupOnScreen>,
    pad: number
  ) =>
    x > Math.min(top.x, bottom.x) - pad &&
    x < Math.max(top.x, bottom.x) + pad &&
    y > Math.min(top.y, bottom.y) - pad &&
    y < Math.max(top.y, bottom.y) + pad;
  const overCup = (x: number, y: number) =>
    hasCup && !back && near(x, y, cupOnScreen(), 44);
  /** Trên ca chung (Tủ trà: trước mặt ly; Bàn đá: ngăn trên). */
  const overPitcher = (x: number, y: number) => {
    const p = PITCHER_AT[zone];
    if (!p || !hasCup || back) return false;
    const pose = cameraFor(width / Math.max(1, height), zone, back);
    const at = (py: number) =>
      projectToScreen([p.x, py, p.z], pose, width, height);
    return near(x, y, { top: at(p.y + p.h), bottom: at(p.y) }, 30);
  };

  const dropTarget = (x: number, y: number) =>
    overCup(x, y) ? "cup" : overPitcher(x, y) ? "pitcher" : undefined;

  const clearEdge = () => {
    clearTimeout(edgeTimer.current);
    edgeTimer.current = undefined;
  };
  const dragTo = (x: number, y: number) => {
    const phase = press.current?.phase;
    const jug =
      phase === "mixDrag" ? mixRef : phase === "cupDrag" ? cupRef : handRef;
    jug.current?.move(x, y);
    const side = x < EDGE_PX ? 1 : x > width - EDGE_PX ? -1 : 0;
    if (side === 0) {
      clearEdge();
      edgeUsed.current = false;
    } else if (!edgeUsed.current && edgeTimer.current === undefined) {
      edgeTimer.current = setTimeout(() => {
        edgeTimer.current = undefined;
        edgeUsed.current = true;
        const now = swipeRef.current;
        const next = nextZone(now.zone, side);
        if (next !== now.zone) now.onZone(next);
      }, EDGE_MS);
    }
  };

  /** Thả ca riêng: lên ly hoặc ca chung thì đổ (pour.ts quyết), còn lại ca nằm chờ ở góc. */
  const pourHand = (x: number, y: number) => {
    const over = dropTarget(x, y);
    const actions = hand
      ? dropTea(state, hand, handRef.current?.ml() ?? 0, over)
      : [];
    if (!actions.length) return handRef.current?.dock();
    actions.forEach(dispatch);
    setHand(undefined);
    if (teaPlan(state, hand!)?.mix && actions.length === 1)
      showToast("Đã đổ vào ca chung");
  };

  const pourCup = (size: CupCc, x: number, y: number) => {
    const cup = filled[size];
    const over = dropTarget(x, y);
    if (!cup || !over) return;
    const actions = dropCup(state, cup, over);
    if (!actions.length) return showToast("Không đổ vào đây được");
    setScooping(undefined);
    actions.forEach(dispatch);
    onEmpty(size);
    const first = actions[0];
    if (actions.length === 1 && first.type === "pour" && !first.direct)
      if (first.into === "pitcher") showToast("Đã đổ vào ca chung");
  };

  const ice = icePlan(state);
  const iceRise = useRise(
    ICE_RATE[state.config.difficulty],
    CUP_FULL_MARK[selectedCup?.size ?? "M"]
  );
  const startIce = (p: Press) => {
    if (!selectedCup || !ice) return showToast("Chưa có ly để cho đá");
    // Nắp còn đóng thì mở luôn rồi đá dâng.
    const open = pickAction(
      p.target!,
      state,
      toppingLayout,
      temOrderId,
      localOpen
    );
    open.actions.forEach(dispatch);
    if (open.openLocal)
      setLocalOpen((prev) => new Set(prev).add(open.openLocal!));
    p.phase = "ice";
    setScooping(undefined);
    iceRise.set(iceStart(selectedCup, ice.target));
    setIcing(true); // IceGauge hiện ra rồi mới dâng
  };
  /** `keep` false: bị ngắt giữa chừng (ly vừa đổi) nên không ghi vào ly mới. */
  const stopIce = (keep: boolean) => {
    iceRise.stop();
    setIcing(false);
    if (!keep || !selectedCup) return;
    const level = iceRise.now();
    if (iceAdded(iceStart(selectedCup, ice?.target), level))
      dispatch({
        type: "ice",
        amount: iceAmount(level, selectedCup.size),
        part: true,
      });
  };

  const onHold = () => {
    const p = press.current;
    if (!p || p.phase !== "press" || !p.target) return;
    if (p.target.kind === "station" && p.target.station === "thung_da")
      return startIce(p);
    const item = targetItem(p.target, toppingLayout);
    if (!item) return;
    if (p.target.kind === "item" && hand === item) {
      p.phase = "fill";
      handRef.current?.move(p.x, p.y);
      handRef.current?.fill();
      return;
    }
    p.phase = "name";
    // Giữ món múc được: nhãn có tên kèm nút ½, để bắt đầu bằng nửa vá mà không phải khép nắp mở lại.
    const { scoop } = pickAction(
      p.target,
      state,
      toppingLayout,
      temOrderId,
      localOpen
    );
    if (scoop && (scoop.ready || p.target.kind === "item"))
      return showScoop(p.target, item, p.x, p.y);
    clearTimeout(liftTimer.current);
    setLifted({ item, x: p.x, y: p.y });
  };

  const startPress = (e: GestureResponderEvent) => {
    const { pageX, pageY, locationX: x, locationY: y } = e.nativeEvent;
    const target = pickRef.current?.(x, y);
    press.current = {
      phase: target?.kind === "pitcher" ? "mixPress" : "press",
      target,
      x,
      y,
      dx: x - pageX,
      dy: y - pageY,
    };
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(onHoldRef.current, HOLD_NAME_MS);
  };

  const movePress = (e: GestureResponderEvent) => {
    const p = press.current;
    if (!p) return;
    const x = e.nativeEvent.pageX + p.dx;
    const y = e.nativeEvent.pageY + p.dy;
    if (p.phase === "drag" || p.phase === "mixDrag") return dragTo(x, y);
    if (p.phase === "cupDrag") {
      if (dragging !== "cup" && isTap(x - p.x, y - p.y)) return;
      setDragging("cup");
      setDragCup(p.size);
      return dragTo(x, y);
    }
    const far = Math.hypot(x - p.x, y - p.y);
    if (p.phase === "press" && !isTap(x - p.x, y - p.y))
      clearTimeout(holdTimer.current);
    if (p.phase === "fill" && far > SLIDE_OFF_PX) {
      handRef.current?.stop();
      p.phase = "drag";
      setDragging("tea");
      dragTo(x, y);
    }
    if (p.phase === "mixPress" && !isTap(x - p.x, y - p.y)) {
      p.phase = "mixDrag";
      setDragging("mix");
    }
  };

  const endPress = (e?: GestureResponderEvent) => {
    const p = press.current;
    press.current = null;
    clearTimeout(holdTimer.current);
    clearEdge();
    edgeUsed.current = false;
    setDragging(undefined);
    setDragCup(undefined);
    if (!p) return;
    const x = e ? e.nativeEvent.pageX + p.dx : -1;
    const y = e ? e.nativeEvent.pageY + p.dy : -1;
    switch (p.phase) {
      case "press":
      case "mixPress":
        if (e && p.target && isTap(x - p.x, y - p.y))
          handlePick(p.target, p.x, p.y);
        return;
      case "name":
        setLifted(null);
        return;
      case "ice":
        return stopIce(e !== undefined);
      case "fill": {
        const had = (handRef.current?.ml() ?? 0) >= 10;
        handRef.current?.empty();
        handRef.current?.dock();
        if (had)
          showToast(
            hand === "nuoc_loc" ? "Đã đổ lại vào bình" : "Đã đổ lại vào thùng"
          );
        return;
      }
      case "drag":
        if (e && !isTap(x - p.x, y - p.y)) pourHand(x, y);
        else handRef.current?.dock();
        return;
      case "mixDrag":
        if (e && mix.item && overCup(x, y)) dispatch({ type: "transfer" });
        return;
      case "cupDrag":
        if (!e) return;
        if (isTap(x - p.x, y - p.y)) return setShownCup(p.size);
        return pourCup(p.size!, x, y);
    }
  };

  // Đổi ly, hết ly hoặc quay lưng: cất ca trên tay (mỗi ly đong một kiểu) và bỏ cử chỉ đang dở.
  const endLive = useRef(endPress);
  endLive.current = endPress;
  useEffect(() => {
    endLive.current();
    setHand(undefined);
    setHeld(undefined);
    setShownCup(undefined);
  }, [state.selectedCupId, hasCup, back]);

  // Sang ly khác: khép các nắp (Dễ/Vừa) để ly nào cũng bắt đầu như nhau. Lấy ly đầu tiên thì nắp vừa mở vẫn giữ.
  const lastCup = useRef(state.selectedCupId);
  useEffect(() => {
    if (
      lastCup.current !== undefined &&
      lastCup.current !== state.selectedCupId
    )
      setLocalOpen((prev) => new Set([...prev].filter((k) => !isLidKey(k))));
    lastCup.current = state.selectedCupId;
    setScooping(undefined);
  }, [state.selectedCupId]);

  // Hẹn giờ giữ chạy sau lần vẽ đã đặt nó: đọc hàm mới nhất.
  const onHoldLive = useRef(onHold);
  onHoldLive.current = onHold;
  const onHoldRef = useRef(() => onHoldLive.current());

  // Ca đang nằm chờ ở góc: chạm khi còn rỗng là cất, kéo là cầm đi tiếp.
  const grab = {
    onGrant: (e: GestureResponderEvent) => {
      const { pageX, pageY } = e.nativeEvent;
      const o = sceneAt.current;
      press.current = {
        phase: "drag",
        x: pageX - o.x,
        y: pageY - o.y,
        dx: -o.x,
        dy: -o.y,
      };
      edgeUsed.current = true;
      setDragging("tea");
    },
    onMove: movePress,
    onRelease: (e: GestureResponderEvent) => {
      const p = press.current;
      const tapped =
        p &&
        isTap(
          e.nativeEvent.pageX + p.dx - p.x,
          e.nativeEvent.pageY + p.dy - p.y
        );
      if (tapped && (handRef.current?.ml() ?? 0) < 10) setHand(undefined);
      endPress(e);
    },
    onTerminate: () => endPress(),
  };

  const grabCup = (size: CupCc) => ({
    onGrant: (e: GestureResponderEvent) => {
      const { pageX, pageY } = e.nativeEvent;
      const o = sceneAt.current;
      press.current = {
        phase: "cupDrag",
        size,
        x: pageX - o.x,
        y: pageY - o.y,
        dx: -o.x,
        dy: -o.y,
      };
      edgeUsed.current = true;
      setShownCup(undefined);
    },
    onMove: movePress,
    onRelease: endPress,
    onTerminate: () => endPress(),
  });

  const pending = pendingAction(state);
  const bubbleAt = () => {
    if (back) return { left: width - BUBBLE_W - 8, top: 8 };
    const { top } = cupOnScreen();
    return {
      left: clamp(top.x - BUBBLE_W / 2, 4, width - BUBBLE_W - 4),
      top: clamp(top.y - BUBBLE_H - 8, 4, height - BUBBLE_H - 4),
    };
  };

  const scoopButton = () => {
    const item = scooping!.item;
    const half = scoopAction(state, item, true);
    if (!hasCup || !("amount" in half) || !("n" in half.amount)) return;
    if (half.amount.unit !== "va") return;
    return {
      label: "½",
      a11y: `Thêm nửa vá ${INGREDIENTS[item].name}`,
      onPress: () => dispatch(half),
    };
  };
  /** Ly phóng to lúc cho đá: sát bên trái ly thật, không nằm dưới ngón tay ở thùng đá. */
  const gaugeAt = () => {
    const w = Math.min(ICE_GAUGE_W, (height - 12) / 1.5);
    const { top, bottom } = cupOnScreen();
    return {
      width: w,
      left: clamp(top.x - w - 34, 4, width - w - 4),
      top: clamp((top.y + bottom.y) / 2 - w * 0.75, 4, height - w * 1.5 - 4),
    };
  };

  const mutableLayout = useMemo(() => [...toppingLayout], [toppingLayout]);
  const zp = {
    state,
    dispatch,
    toppingLayout: mutableLayout,
    width,
    height,
  };

  return (
    <View
      ref={rootRef}
      onLayout={() =>
        rootRef.current?.measureInWindow((x, y) => {
          sceneAt.current = { x, y };
        })
      }
      style={[s.root, { width, height }]}
      // Không còn nút Quay: trình đọc màn hình dùng thao tác tùy chỉnh trên vùng quầy.
      // shortcut: iOS cần accessible trên View này (sẽ gộp các nút con), thêm nút ẩn riêng khi phát hành iOS.
      accessibilityLabel={
        back
          ? "Bàn trân châu, vuốt xuống để quay lại quầy"
          : "Quầy pha chế, vuốt ngang để đổi khu, vuốt lên ở Bàn đá để quay ra bàn trân châu"
      }
      accessibilityActions={[
        {
          name: "turn",
          label: back
            ? "Quay lại quầy pha chế"
            : "Quay lưng sang bàn trân châu",
        },
      ]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "turn") onBack(!back);
      }}
      {...panResponder.panHandlers}
    >
      {/* Lớp 3D nền: tắt pointerEvents để mọi thao tác qua CaptureView và lớp 2D. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Canvas
          style={StyleSheet.absoluteFill}
          camera={{ position: [0, 1.75, 1.6], fov: 50 }}
        >
          <color attach="background" args={[GAME.bg]} />
          <hemisphereLight args={["#fff6f0", "#b9a3c9", 1.1]} />
          <directionalLight position={[2, 5, 3]} intensity={1.6} />
          <CameraRig zone={zone} back={back} reduceMotion={reduceMotion} />
          <IceBench3D
            toppingLayout={toppingLayout}
            isOpen={(t) => isTargetOpen(t, state, localOpen)}
            closable={state.config.manualDoors}
            glowSize={glowSize}
            pitcher={selectedCup?.pitcher ?? []}
            reduceMotion={reduceMotion}
          />
          <Cold3D
            isOpen={(t) => isTargetOpen(t, state, localOpen)}
            lifted={scooping?.item ?? lifted?.item}
            reduceMotion={reduceMotion}
          />
          <Tea3D
            isOpen={(t) => isTargetOpen(t, state, localOpen)}
            lifted={lifted?.item}
            pitcher={selectedCup?.pitcher ?? []}
            reduceMotion={reduceMotion}
          />
          <PlaceholderZones />
          {selectedCup ? (
            <Cup3D
              cup={selectedCup}
              x={cupX}
              z={cupZ}
              glow={
                (dragging !== undefined ||
                  hand !== undefined ||
                  held?.cup !== undefined) &&
                hasCup
              }
            />
          ) : null}
          <PickBridge onReady={setPickFn} />
          {showFps ? <Fps onFps={setFps} /> : null}
        </Canvas>
      </View>

      {/* CaptureView trong suốt bắt chạm chọn vật ở 3 khu mặt trước.
          shortcut: vật 3D không có nút cho trình đọc màn hình (TalkBack không chọn được khay/ngăn/chồng ly), thêm danh sách nút ẩn khi có người cần. */}
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => canTap}
        onResponderTerminationRequest={() => !busy()}
        onResponderGrant={startPress}
        onResponderMove={movePress}
        onResponderTerminate={() => endPress()}
        onResponderRelease={endPress}
      />

      {/* Phủ giao diện 2D cũ khi quay ra bàn trân châu (chưa dựng 3D). */}
      {back ? (
        <View style={StyleSheet.absoluteFill}>
          <PearlTable {...zp} />
        </View>
      ) : null}

      {overlay ? (
        <View style={s.overlay} pointerEvents="box-none">
          {overlay}
        </View>
      ) : null}

      {pending && !panel ? (
        <ActionBubble
          key={`${selectedCup?.id}-${pending.kind}-${pending.into ?? ""}`}
          action={pending}
          {...bubbleAt()}
          dispatch={(a) => {
            setScooping(undefined);
            dispatch(a);
          }}
        />
      ) : null}

      {scooping && !back && !panel ? (
        <ScoopPill
          name={INGREDIENTS[scooping.item].name}
          count={hasCup ? scoopText(state, scooping.item) : "Chưa có ly"}
          button={scoopButton()}
          left={scooping.left}
          top={scooping.top}
        />
      ) : null}
      {icing && selectedCup ? (
        <IceGauge
          cup={selectedCup}
          rise={iceRise}
          target={shownTarget(state, ice?.target, selectedCup.size)}
          showNumber={state.config.inputMode === "buttons"}
          {...gaugeAt()}
        />
      ) : null}

      {hand && !back ? (
        <HandPitcher
          key={hand}
          ref={handRef}
          color={INGREDIENT_COLOR[hand]}
          rate={FILL_RATE[state.config.difficulty]}
          target={shownTarget(
            state,
            teaPlan(state, hand)?.target,
            selectedCup?.size ?? "M"
          )}
          showNumber={state.config.inputMode === "buttons"}
          label={INGREDIENTS[hand].name}
          width={width}
          height={height}
          grab={grab}
        />
      ) : null}
      {!back && !panel && !(held && !held.cup) ? (
        <CupDock
          filled={filled}
          hidden={dragCup}
          grab={grabCup}
          holding={held?.cup}
          showNumber={state.config.hint === "always"}
          onPutBack={() => setHeld(undefined)}
        />
      ) : null}
      {dragCup && filled[dragCup] ? (
        <DragCup ref={cupRef} size={dragCup} cup={filled[dragCup]} />
      ) : null}
      {held && !held.cup && !back ? (
        <CupRack
          required={
            held.bottle ? bottleFor(state, held.bottle)?.cup : undefined
          }
          filled={filled}
          sceneHeight={height}
          onPick={pickCup}
          onClose={() => setHeld(undefined)}
        />
      ) : null}
      {shownCup && filled[shownCup] && !back ? (
        <ScoopPill
          name={INGREDIENTS[filled[shownCup].item].name}
          count={
            state.config.hint === "always"
              ? `${filled[shownCup].amount.n} ${filled[shownCup].amount.unit}`
              : `Cúp ${shownCup}`
          }
          button={{
            label: "Đổ",
            a11y: `Đổ cúp ${shownCup} đi`,
            onPress: () => {
              onEmpty(shownCup);
              setShownCup(undefined);
            },
          }}
          left={Math.max(4, width - SCOOP_W - 62)}
          top={4}
          align="flex-end"
        />
      ) : null}

      {dragging === "mix" ? (
        <HandPitcher
          ref={mixRef}
          color={mix.item ? INGREDIENT_COLOR[mix.item] : GAME.surface}
          rate={0}
          fixedMl={mix.fill * 1000}
          showNumber={false}
          label="ca chung"
          width={width}
          height={height}
        />
      ) : null}

      {!selectedCup && !panel ? (
        <View
          // Khu lạnh: kệ dưới cùng sát mép dưới, đưa gợi ý lên trên để không che món.
          style={[s.hintWrap, zone === COLD_ZONE && s.hintTop]}
          pointerEvents="none"
        >
          <View style={s.hintPill}>
            <Text style={s.hintText} maxFontSizeMultiplier={1.3}>
              {idleHint(state)}
            </Text>
          </View>
        </View>
      ) : null}

      {toast ? (
        <View style={s.toastWrap} pointerEvents="none">
          <View style={s.toastPill} accessibilityLiveRegion="polite">
            <Text style={s.toastText}>{toast}</Text>
          </View>
        </View>
      ) : null}

      {showFps ? (
        <View style={s.fpsWrap} pointerEvents="none">
          <Text style={s.fpsText} accessibilityLiveRegion="polite">
            {fps} khung/giây
          </Text>
        </View>
      ) : null}

      {panel ? (
        <ItemSheet
          key={panel.key}
          state={state}
          dispatch={dispatch}
          panel={panel}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {lifted ? (
        <View
          style={[
            s.liftPill,
            {
              left: clamp(lifted.x + 12, 8, width - LIFT_PILL_W),
              // Bảng chọn lượng mở cùng lúc chiếm nửa dưới: giữ tên ở dải trên để không bị che.
              top: clamp(lifted.y - 44, 8, 40),
              maxWidth: width - 16,
            },
          ]}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
        >
          <Text style={s.liftText}>{INGREDIENTS[lifted.item].name}</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    overflow: "hidden",
    backgroundColor: GAME.bg,
  },
  overlay: {
    position: "absolute",
    top: 6,
    left: 6,
    right: 6,
  },
  hintWrap: {
    position: "absolute",
    left: 76,
    right: 76,
    bottom: 14,
    alignItems: "center",
  },
  hintTop: {
    top: 8,
    bottom: undefined,
  },
  hintPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(255, 247, 236, 0.92)",
    borderWidth: 1,
    borderColor: GAME.line,
  },
  hintText: {
    fontSize: 13,
    lineHeight: 17,
    color: GAME.muted,
    textAlign: "center",
  },
  toastWrap: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 64,
    alignItems: "center",
  },
  toastPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: GAME.ink,
  },
  toastText: {
    fontFamily: GAME_FONT.semi,
    fontSize: 14,
    color: GAME.surface,
  },
  fpsWrap: {
    position: "absolute",
    top: 8,
    left: 8,
  },
  fpsText: {
    fontFamily: GAME_FONT.bold,
    fontSize: 13,
    color: GAME.ink,
  },
  liftPill: {
    position: "absolute",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: GAME.ink,
  },
  liftText: {
    fontFamily: GAME_FONT.semi,
    fontSize: 15,
    color: GAME.surface,
  },
});
