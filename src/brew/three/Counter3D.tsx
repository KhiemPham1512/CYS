// Màn quầy 3D: Canvas phủ kín (không nhận chạm), CaptureView raycast ở 3 khu mặt trước,
// PanResponder capture vuốt ngang đổi khu, và phủ giao diện 2D tạm cho bàn trân châu (chưa dựng 3D).
import { Canvas, useFrame, useThree } from "@react-three/fiber/native";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import * as THREE from "three";
import { INGREDIENTS, type IngredientId } from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import type { GameAction, GameState } from "../engine/types";
import { idleHint } from "../play/feed";
import { GAME, GAME_FONT } from "../play/gameTheme";
import { PearlTable } from "../play/zones";
import { ItemSheet, type Panel } from "../play/zones/ItemSheet";
import { PitcherSheet } from "../play/zones/PitcherSheet";
import { Cold3D } from "./Cold3D";
import { COLD_CUP_OFFSET_X } from "./cold";
import { Cup3D } from "./Cup3D";
import { IceBench3D, PlaceholderZones } from "./IceBench3D";
import {
  isTargetOpen,
  pickAction,
  pickFromHits,
  type PickTarget,
  PITCHER_PANEL_KEY,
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
  TEA_ZONE,
  ZONE_X,
} from "./rig";
import { TEA_CUP_OFFSET_X, TEA_CUP_Z } from "./tea";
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
  temOrderId?: string;
  glowSize?: Size;
  showFps?: boolean;
  overlay?: ReactNode;
};

type PickFn = (x: number, y: number) => PickTarget | undefined;
type OpenPanel = Panel & { key: string };
type LiftedItem = { item: IngredientId; x: number; y: number };

const CAM_LAMBDA = 6;
const NEED_TEM_MS = 1_500;
const LIFT_MS = 1_000;
const LIFT_PILL_W = 168; // bề rộng ước chừng của tên dài nhất, để không tràn mép phải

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
  temOrderId,
  glowSize,
  showFps = false,
  overlay,
}: Counter3DProps) {
  const reduceMotion = useReduceMotion();
  const [panel, setPanel] = useState<OpenPanel | null>(null);
  // Cửa mở cục bộ ở Dễ/Vừa (tủ lạnh, tủ đông, cánh kéo tủ trà); Khó theo openDoors của lõi.
  const [coldOpen, setColdOpen] = useState<Set<string>>(() => new Set());
  const [lifted, setLifted] = useState<LiftedItem | null>(null);
  const [needTem, setNeedTem] = useState(false);
  const [fps, setFps] = useState(0);

  const pickRef = useRef<PickFn | undefined>(undefined);
  const setPickFn = useCallback((fn: PickFn | undefined) => {
    pickRef.current = fn;
  }, []);

  const tapOrigin = useRef<{ x: number; y: number } | null>(null);
  const needTemTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const liftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  // Đóng bảng nguyên liệu và khép cửa tủ (Dễ/Vừa) khi đổi khu hoặc quay lưng.
  useEffect(() => {
    setPanel(null);
    setColdOpen(new Set());
    if (liftTimer.current !== undefined) {
      clearTimeout(liftTimer.current);
      liftTimer.current = undefined;
    }
    setLifted(null);
  }, [zone, back]);

  useEffect(() => {
    if (temOrderId) setNeedTem(false);
  }, [temOrderId]);

  useEffect(
    () => () => {
      if (needTemTimer.current !== undefined) {
        clearTimeout(needTemTimer.current);
      }
      if (liftTimer.current !== undefined) {
        clearTimeout(liftTimer.current);
      }
    },
    []
  );

  const showNeedTem = useCallback(() => {
    setNeedTem(true);
    if (needTemTimer.current !== undefined) {
      clearTimeout(needTemTimer.current);
    }
    needTemTimer.current = setTimeout(() => {
      needTemTimer.current = undefined;
      setNeedTem(false);
    }, NEED_TEM_MS);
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
    const res = pickAction(target, state, toppingLayout, temOrderId);
    for (const a of res.actions) dispatch(a);
    const { toggle, openLocal, shut } = res;
    if (toggle || openLocal) {
      setColdOpen((prev) => {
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
    if (res.lift) showLift(res.lift, x, y);
    if (res.panel) setPanel(res.panel);
    if (res.needTem) showNeedTem();
  };

  // Giữ tham chiếu mới nhất vì PanResponder chỉ tạo một lần khi gắn.
  const swipeRef = useRef({ zone, back, hasPanel: false, onZone, onBack });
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
        !swipeRef.current.hasPanel &&
        (isSwipe(g.dx, g.dy) || canTurnUp(g.dx, g.dy)),
      // Kéo xuống ở bàn trân châu bắt pha bubble: bảng 2D đang cuộn được ưu tiên.
      onMoveShouldSetPanResponder: (_, g) =>
        !swipeRef.current.hasPanel && canTurnDown(g.dx, g.dy),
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
            isOpen={(t) => isTargetOpen(t, state, panel?.key, coldOpen)}
            glowSize={glowSize}
            reduceMotion={reduceMotion}
          />
          <Cold3D
            isOpen={(t) => isTargetOpen(t, state, panel?.key, coldOpen)}
            lifted={lifted?.item}
            reduceMotion={reduceMotion}
          />
          <Tea3D
            isOpen={(t) => isTargetOpen(t, state, panel?.key, coldOpen)}
            lifted={lifted?.item}
            pitcher={selectedCup?.pitcher ?? []}
            reduceMotion={reduceMotion}
          />
          <PlaceholderZones />
          {selectedCup ? (
            <Cup3D
              cup={selectedCup}
              x={
                (ZONE_X[zone] ?? 0) +
                (zone === COLD_ZONE
                  ? COLD_CUP_OFFSET_X
                  : zone === TEA_ZONE
                    ? TEA_CUP_OFFSET_X
                    : CUP_OFFSET_X)
              }
              z={zone === TEA_ZONE ? TEA_CUP_Z : undefined}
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
        onResponderGrant={(e) => {
          tapOrigin.current = {
            x: e.nativeEvent.pageX,
            y: e.nativeEvent.pageY,
          };
        }}
        onResponderTerminate={() => {
          tapOrigin.current = null;
        }}
        onResponderRelease={(e) => {
          const start = tapOrigin.current;
          tapOrigin.current = null;
          if (!start) return;
          const dx = e.nativeEvent.pageX - start.x;
          const dy = e.nativeEvent.pageY - start.y;
          if (!isTap(dx, dy)) return;
          const { locationX, locationY } = e.nativeEvent;
          const target = pickRef.current?.(locationX, locationY);
          if (target) handlePick(target, locationX, locationY);
        }}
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

      {needTem ? (
        <View style={s.toastWrap} pointerEvents="none">
          <View style={s.toastPill} accessibilityLiveRegion="polite">
            <Text style={s.toastText}>Chọn tem trước</Text>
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

      {panel?.key === PITCHER_PANEL_KEY ? (
        <PitcherSheet
          state={state}
          dispatch={dispatch}
          onClose={() => setPanel(null)}
        />
      ) : panel ? (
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
