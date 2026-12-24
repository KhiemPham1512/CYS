import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  DEFAULT_TOPPING_LAYOUT,
  type IngredientId,
} from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { INGREDIENT_COLOR } from "../art/palette";
import { itemsAt } from "../play/zones/logic";
import {
  benchLayout,
  COUNTER_Y,
  type BenchLayout,
  type TraySlot,
} from "./bench";
import type { PerformedStep } from "../engine/types";
import { MeasureCup3D } from "./MeasureCup3D";
import { Pitcher3D } from "./Pitcher3D";
import type { PickTarget } from "./pick";

export type IceBench3DProps = {
  toppingLayout: readonly IngredientId[];
  isOpen: (t: PickTarget) => boolean;
  closable: boolean; // Khó: chạm nắp đang mở để khép; Dễ/Vừa tia chạm đi xuyên nắp
  glowSize?: Size;
  pitcher: readonly PerformedStep[]; // ca trà của ly đang chọn
  reduceMotion: boolean;
};

const COUNTER_TOP_COLOR = "#F4EFE8";
const COUNTER_BODY_COLOR = "#B8E4D6";
const METAL_COLOR = "#CFD6DE";
const LID_OPEN_RAD = -1.9;
const DAMP_LAMBDA = 10;

const SAUCE_TARGET: PickTarget = { kind: "station", station: "ngan_sot" };
const ICE_TARGET: PickTarget = { kind: "station", station: "thung_da" };
const ICE_LID_TARGET: PickTarget = { kind: "iceLid" };
const SOCOLA_TARGET: PickTarget = { kind: "socola" };
const CUP_RACK_TARGET: PickTarget = { kind: "cupRack" };
const RACK_CUPS = [
  { x: -0.12, r: 0.034, h: 0.11 },
  { x: -0.025, r: 0.044, h: 0.15 },
  { x: 0.1, r: 0.056, h: 0.2 },
];
const WATER_TARGET: PickTarget = { kind: "item", item: "nuoc_loc" };
const CUP_STACK_TARGETS: Record<Size, PickTarget> = {
  M: { kind: "cupStack", size: "M" },
  L: { kind: "cupStack", size: "L" },
};

const ICE_CUBES: readonly [number, number, number][] = [
  [-0.08, 0.04, -0.06],
  [0.07, 0.045, -0.04],
  [-0.03, 0.055, 0.05],
  [0.08, 0.04, 0.07],
  [0, 0.08, 0],
];

const STACK_OFFSETS = [0, 1, 2, 3];

/** Viền nắp nhựa (một lưới cho mỗi khay): nắp trong suốt, không viền thì mở ra không nhìn thấy. */
const LID_RIM = (() => {
  const [w, d, rim] = [0.35, 0.21, 0.018];
  const box = (hw: number, hd: number) => [
    new THREE.Vector2(-hw, -hd),
    new THREE.Vector2(hw, -hd),
    new THREE.Vector2(hw, hd),
    new THREE.Vector2(-hw, hd),
  ];
  const shape = new THREE.Shape(box(w / 2, d / 2));
  shape.holes.push(new THREE.Path(box(w / 2 - rim, d / 2 - rim)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, -0.009, d / 2);
})();

/** Nắp đóng: chạm nắp là chạm vật bên dưới. Nắp mở dựng che hàng sau: chỉ Khó mới bắt chạm (để khép). */
const lidData = (
  open: boolean,
  closable: boolean,
  below: PickTarget,
  lid: PickTarget
) => (open ? (closable ? { pick: lid } : {}) : { pick: below });

function TrayMesh({
  slot,
  item,
  open,
  closable,
  reduceMotion,
}: {
  slot: TraySlot;
  item: IngredientId;
  open: boolean;
  closable: boolean;
  reduceMotion: boolean;
}) {
  const lidRef = useRef<THREE.Group>(null);
  const pick = useMemo<PickTarget>(
    () => ({ kind: "tray", index: slot.index }),
    [slot.index]
  );
  const lidPick = useMemo<PickTarget>(
    () => ({ kind: "trayLid", index: slot.index }),
    [slot.index]
  );

  useFrame((_, dt) => {
    if (!lidRef.current) return;
    const target = open ? LID_OPEN_RAD : 0;
    if (reduceMotion) {
      lidRef.current.rotation.x = target;
      return;
    }
    lidRef.current.rotation.x = THREE.MathUtils.damp(
      lidRef.current.rotation.x,
      target,
      DAMP_LAMBDA,
      dt
    );
  });

  return (
    <group position={[slot.x, COUNTER_Y, slot.z]}>
      <group userData={{ pick }}>
        {/* Khay chìm 0.12 m dưới mặt quầy (mặt quầy chừa lỗ quanh lưới khay) */}
        <mesh position={[0, -0.06, 0]}>
          <boxGeometry args={[0.32, 0.12, 0.19]} />
          <meshStandardMaterial color="#8F9AA6" roughness={0.45} />
        </mesh>
        {/* Lớp topping nằm trên mặt thân khay (thân là khối đặc, đặt thấp hơn sẽ bị che) */}
        <mesh position={[0, 0.004, 0]}>
          <boxGeometry args={[0.29, 0.008, 0.16]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR[item]}
            roughness={0.5}
          />
        </mesh>
        {/* Vùng chạm cả ô: khe giữa hai khay không bị chạm hụt */}
        <mesh position={[0, 0.002, 0]} visible={false}>
          <boxGeometry args={[0.37, 0.01, 0.235]} />
        </mesh>
      </group>
      {/* Bản lề nắp nằm ở cạnh xa (-z) để lật lên khi xoay quanh trục x */}
      <group
        ref={lidRef}
        position={[0, 0.016, -0.105]}
        userData={lidData(open, closable, pick, lidPick)}
      >
        <mesh position={[0, 0, 0.105]}>
          <boxGeometry args={[0.35, 0.014, 0.21]} />
          {/* Nắp nhựa trong: nhìn qua thấy topping (Dễ cần nhận ra khay) */}
          <meshStandardMaterial
            color="#EAF3F8"
            roughness={0.2}
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={LID_RIM}>
          <meshStandardMaterial color="#6E93A8" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function SauceDrawerMesh({
  x,
  openDz,
  bottleLiftY,
  open,
  reduceMotion,
}: {
  x: number;
  openDz: number;
  bottleLiftY: number;
  open: boolean;
  reduceMotion: boolean;
}) {
  const drawerRef = useRef<THREE.Group>(null);
  const bottlesRef = useRef<THREE.Group>(null);
  const sauces = useMemo(() => itemsAt("ngan_sot"), []);

  useFrame((_, dt) => {
    const targetZ = open ? openDz : 0;
    const targetY = open ? bottleLiftY : 0;
    if (reduceMotion) {
      if (drawerRef.current) drawerRef.current.position.z = targetZ;
      if (bottlesRef.current) bottlesRef.current.position.y = targetY;
      return;
    }
    if (drawerRef.current) {
      drawerRef.current.position.z = THREE.MathUtils.damp(
        drawerRef.current.position.z,
        targetZ,
        DAMP_LAMBDA,
        dt
      );
    }
    if (bottlesRef.current) {
      bottlesRef.current.position.y = THREE.MathUtils.damp(
        bottlesRef.current.position.y,
        targetY,
        DAMP_LAMBDA,
        dt
      );
    }
  });

  return (
    // Ngăn sốt nằm ở mặt quầy (camera nhìn chếch xuống không thấy thân quầy): nắp trượt về phía
    // người chơi, chai trồi lên từ trong quầy.
    <group position={[x, COUNTER_Y, 0.05]} userData={{ pick: SAUCE_TARGET }}>
      <group ref={drawerRef}>
        <mesh position={[0, 0.012, 0]}>
          <boxGeometry args={[0.62, 0.024, 0.62]} />
          <meshStandardMaterial color="#E6DDD0" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.03, 0.28]}>
          <boxGeometry args={[0.16, 0.02, 0.03]} />
          <meshStandardMaterial color="#6D7A88" roughness={0.3} />
        </mesh>
      </group>
      <group position={[0, -0.21, 0]}>
        <group ref={bottlesRef}>
          {sauces.map((id, i) => (
            <group
              key={id}
              position={[((i % 2) - 0.5) * 0.28, 0, i < 2 ? -0.13 : 0.17]}
              userData={open ? { pick: { kind: "item", item: id } } : {}}
            >
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.05, 0.054, 0.18, 16]} />
                <meshStandardMaterial
                  color={INGREDIENT_COLOR[id]}
                  roughness={0.45}
                />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.012, 0.024, 0.045, 16]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
              </mesh>
              {open ? (
                <mesh position={[0, 0.11, 0]} visible={false}>
                  <boxGeometry args={[0.26, 0.24, 0.26]} />
                </mesh>
              ) : null}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

function IceBinMesh({
  x,
  z,
  open,
  closable,
  reduceMotion,
}: {
  x: number;
  z: number;
  open: boolean;
  closable: boolean;
  reduceMotion: boolean;
}) {
  const lidRef = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    if (!lidRef.current) return;
    const target = open ? LID_OPEN_RAD : 0;
    if (reduceMotion) {
      lidRef.current.rotation.x = target;
      return;
    }
    lidRef.current.rotation.x = THREE.MathUtils.damp(
      lidRef.current.rotation.x,
      target,
      DAMP_LAMBDA,
      dt
    );
  });

  return (
    <group position={[x, COUNTER_Y, z]}>
      <group userData={{ pick: ICE_TARGET }}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
          <meshStandardMaterial color="#D6E4EC" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.102, 0]}>
          <boxGeometry args={[0.35, 0.01, 0.35]} />
          <meshStandardMaterial color="#7FA8BD" roughness={0.5} />
        </mesh>
        {ICE_CUBES.map(([cx, cy, cz], idx) => (
          <mesh
            key={idx}
            position={[cx, cy + 0.08, cz]}
            rotation={[0.2 * idx, 0.4 * idx, 0]}
          >
            <boxGeometry args={[0.075, 0.065, 0.075]} />
            <meshStandardMaterial
              color={INGREDIENT_COLOR.da}
              transparent
              opacity={0.78}
              roughness={0.15}
            />
          </mesh>
        ))}
      </group>
      <group
        ref={lidRef}
        position={[0, 0.11, -0.21]}
        userData={lidData(open, closable, ICE_TARGET, ICE_LID_TARGET)}
      >
        <mesh position={[0, 0, 0.21]}>
          <boxGeometry args={[0.43, 0.018, 0.43]} />
          <meshStandardMaterial color={METAL_COLOR} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function CupStackMesh({
  size,
  x,
  y,
  z,
  glow,
}: {
  size: Size;
  x: number;
  y: number;
  z: number;
  glow: boolean;
}) {
  const height = size === "L" ? 0.29 : 0.23;
  const rTop = size === "L" ? 0.095 : 0.082;
  const rBottom = size === "L" ? 0.068 : 0.058;
  const step = size === "L" ? 0.032 : 0.026;

  return (
    <group
      position={[x, y + 0.015, z]}
      userData={{ pick: CUP_STACK_TARGETS[size] }}
    >
      {STACK_OFFSETS.map((i) => (
        <mesh key={i} position={[0, height / 2 + i * step, 0]}>
          <cylinderGeometry args={[rTop, rBottom, height, 16, 1, true]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.42}
            roughness={0.15}
            side={THREE.DoubleSide}
            emissive={glow ? "#F5B82E" : "#000000"}
            emissiveIntensity={glow ? 0.7 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

function WaterMesh({ w }: { w: BenchLayout["water"] }) {
  return (
    <group position={[w.x, w.y + 0.015, w.z]} userData={{ pick: WATER_TARGET }}>
      <mesh position={[0, w.h * 0.42, 0]}>
        <cylinderGeometry args={[w.r * 0.92, w.r * 0.92, w.h * 0.8, 16]} />
        <meshStandardMaterial
          color={INGREDIENT_COLOR.nuoc_loc}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, w.h / 2, 0]}>
        <cylinderGeometry args={[w.r, w.r, w.h, 16, 1, true]} />
        <meshStandardMaterial
          color="#FFFFFF"
          transparent
          opacity={0.35}
          roughness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, w.h + 0.02, 0]}>
        <cylinderGeometry args={[w.r * 0.5, w.r * 0.5, 0.04, 12]} />
        <meshStandardMaterial color="#3D7FC4" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.17, 0]} visible={false}>
        <boxGeometry args={[0.28, 0.36, 0.2]} />
      </mesh>
    </group>
  );
}

export function IceBench3D({
  toppingLayout,
  isOpen,
  closable,
  glowSize,
  pitcher,
  reduceMotion,
}: IceBench3DProps) {
  const layout = useMemo(() => benchLayout(), []);

  return (
    <group>
      {/* Thân quầy bạc hà nhạt */}
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[2.6, 0.86, 1.26]} />
        <meshStandardMaterial color={COUNTER_BODY_COLOR} roughness={0.65} />
      </mesh>

      {/* Mặt quầy màu sáng sạch, chừa hốc 3x3 cho 9 khay topping chìm */}
      <mesh position={[-0.95, 0.88, 0]}>
        <boxGeometry args={[0.7, 0.04, 1.3]} />
        <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
      </mesh>
      <mesh position={[0.95, 0.88, 0]}>
        <boxGeometry args={[0.7, 0.04, 1.3]} />
        <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.88, -0.505]}>
        <boxGeometry args={[1.2, 0.04, 0.29]} />
        <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.88, 0.505]}>
        <boxGeometry args={[1.2, 0.04, 0.29]} />
        <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.76, 0]}>
        <boxGeometry args={[1.22, 0.04, 0.74]} />
        <meshStandardMaterial color="#8A949E" roughness={0.5} />
      </mesh>

      {/* 9 khay topping */}
      {layout.trays.map((slot) => {
        const item =
          toppingLayout[slot.index] ??
          DEFAULT_TOPPING_LAYOUT[slot.index] ??
          "thach_dua";
        return (
          <TrayMesh
            key={slot.index}
            slot={slot}
            item={item}
            open={isOpen({ kind: "tray", index: slot.index })}
            closable={closable}
            reduceMotion={reduceMotion}
          />
        );
      })}

      {/* Ngăn sốt cửa kéo bên trái */}
      <SauceDrawerMesh
        x={layout.sauceDrawer.x}
        openDz={layout.sauceDrawer.openDz}
        bottleLiftY={layout.sauceDrawer.bottleLiftY}
        open={isOpen(SAUCE_TARGET)}
        reduceMotion={reduceMotion}
      />

      {/* Tủ đá nắp lật bên phải */}
      <IceBinMesh
        x={layout.iceBin.x}
        z={layout.iceBin.z}
        open={isOpen(ICE_TARGET)}
        closable={closable}
        reduceMotion={reduceMotion}
      />

      <group
        position={[layout.cupRack.x, layout.cupRack.y, layout.cupRack.z]}
        userData={{ pick: CUP_RACK_TARGET }}
      >
        {RACK_CUPS.map((c) => (
          <group key={c.r} position={[c.x, 0, 0]}>
            <MeasureCup3D r={c.r} h={c.h} />
          </group>
        ))}
        <mesh position={[0, 0.09, 0]} visible={false}>
          <boxGeometry args={[0.36, 0.22, 0.24]} />
        </mesh>
      </group>

      {/* Ngăn trên: kệ + trụ đỡ + chồng ly M/L, chai sốt socola, ca trà, bình nước lọc */}
      <mesh position={[layout.shelf.x, layout.shelf.y, layout.shelf.z]}>
        <boxGeometry args={[layout.shelf.width, 0.03, 0.32]} />
        <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
      </mesh>
      <mesh position={[-1.1, 1.125, layout.shelf.z]}>
        <boxGeometry args={[0.05, 0.45, 0.06]} />
        <meshStandardMaterial color={METAL_COLOR} roughness={0.4} />
      </mesh>
      <mesh position={[1.1, 1.125, layout.shelf.z]}>
        <boxGeometry args={[0.05, 0.45, 0.06]} />
        <meshStandardMaterial color={METAL_COLOR} roughness={0.4} />
      </mesh>

      <CupStackMesh
        size="M"
        x={layout.cupStacks.M.x}
        y={layout.cupStacks.M.y}
        z={layout.cupStacks.M.z}
        glow={glowSize === "M"}
      />
      <CupStackMesh
        size="L"
        x={layout.cupStacks.L.x}
        y={layout.cupStacks.L.y}
        z={layout.cupStacks.L.z}
        glow={glowSize === "L"}
      />

      <Pitcher3D p={layout.pitcher} steps={pitcher} />
      <WaterMesh w={layout.water} />

      {/* Chai sốt socola trên kệ */}
      <group
        position={[layout.socola.x, layout.socola.y + 0.015, layout.socola.z]}
        userData={{ pick: SOCOLA_TARGET }}
      >
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.045, 0.048, 0.22, 16]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR.sot_socola}
            roughness={0.45}
          />
        </mesh>
        <mesh position={[0, 0.245, 0]}>
          <cylinderGeometry args={[0.01, 0.024, 0.05, 16]} />
          <meshStandardMaterial color="#3A1D10" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/** Khối giữ chỗ cho Tủ trà (x=3.6) và bàn trân châu (z=3.2). */
export function PlaceholderZones() {
  return (
    <group>
      {/* Bàn trân châu phía sau ở z = 3.2 */}
      <group position={[0, 0, 3.2]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[2.2, 0.9, 1.0]} />
          <meshStandardMaterial color="#D8C3A8" roughness={0.6} />
        </mesh>
        {[-0.55, 0.55].map((px) => (
          <mesh key={px} position={[px, 1.02, 0]}>
            <cylinderGeometry args={[0.22, 0.2, 0.24, 16]} />
            <meshStandardMaterial color="#6D7278" roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
