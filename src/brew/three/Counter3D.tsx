// Màn quầy 3D: Canvas phủ kín (không nhận chạm), CaptureView raycast khi ở Bàn đá,
// PanResponder capture vuốt ngang đổi khu, và phủ giao diện 2D tạm cho các khu chưa dựng 3D.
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
import type { IngredientId } from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import type { GameAction, GameState } from "../engine/types";
import { idleHint } from "../play/feed";
import { GAME, GAME_FONT } from "../play/gameTheme";
import { ColdZone, PearlTable, TeaZone } from "../play/zones";
import { ItemSheet, type Panel } from "../play/zones/ItemSheet";
import { Cup3D } from "./Cup3D";
import { IceBench3D, PlaceholderZones } from "./IceBench3D";
import { isTargetOpen, pickAction, type PickTarget } from "./pick";
import {
  BENCH_ZONE,
  cameraFor,
  isSwipe,
  isSwipeDown,
  isSwipeUp,
  isTap,
  nextZone,
  ZONE_X,
} from "./rig";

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

const CAM_LAMBDA = 6;
const NEED_TEM_MS = 1_500;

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
  const lastAspect = useRef(0);

  useFrame((_, dt) => {
    const aspect = size.width / Math.max(1, size.height);
    const pose = cameraFor(aspect, zone, back);
    const persp =
      camera instanceof THREE.PerspectiveCamera ? camera : undefined;

    if (!initialized.current || reduceMotion) {
      initialized.current = true;
      camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
      lookAtRef.current.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
      if (persp && (lastAspect.current !== aspect || persp.fov !== pose.fov)) {
        persp.fov = pose.fov;
        persp.updateProjectionMatrix();
        lastAspect.current = aspect;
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

    if (persp && lastAspect.current !== aspect) {
      persp.fov = pose.fov;
      persp.updateProjectionMatrix();
      lastAspect.current = aspect;
    }
    camera.lookAt(lookAtRef.current);
  });

  return null;
}

function findPick(obj: THREE.Object3D | null): PickTarget | undefined {
  let cur = obj;
  while (cur) {
    const pick = cur.userData?.pick as PickTarget | undefined;
    if (pick) return pick;
    cur = cur.parent;
  }
  return undefined;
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
      for (const hit of hits) {
        const found = findPick(hit.object);
        if (found) return found;
      }
      return undefined;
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

  // Đóng bảng nguyên liệu khi rời Bàn đá để không che khu 2D phủ lên.
  useEffect(() => {
    if (zone !== BENCH_ZONE || back) setPanel(null);
  }, [zone, back]);

  useEffect(() => {
    if (temOrderId) setNeedTem(false);
  }, [temOrderId]);

  useEffect(
    () => () => {
      if (needTemTimer.current !== undefined) {
        clearTimeout(needTemTimer.current);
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

  const handlePick = (target: PickTarget) => {
    const res = pickAction(target, state, toppingLayout, temOrderId);
    for (const a of res.actions) dispatch(a);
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

  const canTap = zone === BENCH_ZONE && !back && panel === null;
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
            isOpen={(t) => isTargetOpen(t, state, panel?.key)}
            glowSize={glowSize}
            reduceMotion={reduceMotion}
          />
          <PlaceholderZones />
          {selectedCup ? (
            <Cup3D cup={selectedCup} x={(ZONE_X[zone] ?? 0) + CUP_OFFSET_X} />
          ) : null}
          <PickBridge onReady={setPickFn} />
          {showFps ? <Fps onFps={setFps} /> : null}
        </Canvas>
      </View>

      {/* CaptureView trong suốt bắt chạm chọn vật trên Bàn đá.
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
          const target = pickRef.current?.(
            e.nativeEvent.locationX,
            e.nativeEvent.locationY
          );
          if (target) handlePick(target);
        }}
      />

      {/* Phủ giao diện 2D cũ khi camera quay tới khu chưa dựng 3D. */}
      {back ? (
        <View style={StyleSheet.absoluteFill}>
          <PearlTable {...zp} />
        </View>
      ) : zone === 0 ? (
        <View style={StyleSheet.absoluteFill}>
          <ColdZone {...zp} />
        </View>
      ) : zone === 2 ? (
        <View style={StyleSheet.absoluteFill}>
          <TeaZone {...zp} />
        </View>
      ) : null}

      {overlay ? (
        <View style={s.overlay} pointerEvents="box-none">
          {overlay}
        </View>
      ) : null}

      {!selectedCup && !panel ? (
        <View style={s.hintWrap} pointerEvents="none">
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

      {panel ? (
        <ItemSheet
          key={panel.key}
          state={state}
          dispatch={dispatch}
          panel={panel}
          onClose={() => setPanel(null)}
        />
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
});
