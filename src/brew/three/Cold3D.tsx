import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import { coldLayout, type ColdLayout, type ColdSlot } from "./cold";
import { coldShadows, PLASTIC_LOOK, roundedBox, STEEL_LOOK } from "./look";
import type { PickTarget } from "./pick";
import { Shadows } from "./Room3D";

export type Cold3DProps = {
  isOpen: (t: PickTarget) => boolean;
  lifted?: IngredientId;
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;
const FREEZER_LIFT = 0.24;
const FRIDGE_SHELL_COLOR = "#EAF4F8";
const FRIDGE_TRIM_COLOR = "#CFD6DE";
const FRIDGE_INNER_COLOR = "#F7FBFD";
const COUNTER_TOP_COLOR = "#F4EFE8";
const METAL_COLOR = "#CFD6DE";

const FRIDGE_DOOR_TARGET: PickTarget = { kind: "door", station: "tu_lanh" };
const FREEZER_DOOR_TARGET: PickTarget = { kind: "door", station: "tu_dong" };

function FreezerMesh({
  freezer,
  open,
  reduceMotion,
}: {
  freezer: ColdLayout["freezer"];
  open: boolean;
  reduceMotion: boolean;
}) {
  const lidRef = useRef<THREE.Group>(null);
  const wallH = freezer.height - freezer.floorY;
  const wallY = freezer.floorY + wallH / 2;
  const innerW = freezer.width - freezer.wall * 2;
  const halfSideX = (freezer.width - freezer.wall) / 2;
  const cavityD = freezer.depth - freezer.ledgeDepth;
  const cavityZ = -freezer.depth / 2 + cavityD / 2;
  const ledgeZ = freezer.depth / 2 - freezer.ledgeDepth / 2;

  useFrame((_, dt) => {
    if (!lidRef.current) return;
    const target = open ? freezer.lidOpenRad : 0;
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
    <group>
      {/* Thân tủ đông đặc (block): chặn tia chạm vào gờ/vách đi xuyên tới hộp kem khi nắp đóng */}
      <group position={[freezer.x, 0, freezer.z]} userData={{ block: true }}>
        <mesh
          geometry={roundedBox([freezer.width, freezer.floorY, freezer.depth])}
          position={[0, freezer.floorY / 2, 0]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh
          geometry={roundedBox([freezer.wall, wallH, cavityD])}
          position={[-halfSideX, wallY, cavityZ]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh
          geometry={roundedBox([freezer.wall, wallH, cavityD])}
          position={[halfSideX, wallY, cavityZ]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh
          geometry={roundedBox([innerW, wallH, freezer.wall])}
          position={[0, wallY, -freezer.depth / 2 + freezer.wall / 2]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        {/* Gờ đặc phía trước: ly đang làm đứng ở đây (mặt trên = mặt quầy) */}
        <mesh
          geometry={roundedBox([freezer.width, wallH, freezer.ledgeDepth])}
          position={[0, wallY, ledgeZ]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh
          geometry={roundedBox([freezer.width, 0.02, freezer.ledgeDepth])}
          position={[0, freezer.height + 0.01, ledgeZ]}
        >
          <meshStandardMaterial color={COUNTER_TOP_COLOR} roughness={0.35} />
        </mesh>
      </group>

      {/* Nắp bản lề cạnh xa: gắn pick trên group xoay để khi mở không chắn hộp kem */}
      <group
        ref={lidRef}
        position={[freezer.x, freezer.height, freezer.hingeZ]}
        userData={{ pick: FREEZER_DOOR_TARGET }}
      >
        <mesh position={[0, 0.014, cavityD / 2]}>
          <boxGeometry args={[freezer.width, 0.028, cavityD]} />
          <meshStandardMaterial
            color="#DDF0F7"
            roughness={0.2}
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </mesh>
        <mesh
          geometry={roundedBox([0.2, 0.016, 0.03])}
          position={[0, 0.032, cavityD - 0.05]}
        >
          <meshStandardMaterial color={FRIDGE_TRIM_COLOR} {...STEEL_LOOK} />
        </mesh>
      </group>
    </group>
  );
}

function FridgeDoor({
  fridge,
  side,
  open,
  reduceMotion,
}: {
  fridge: ColdLayout["fridge"];
  side: 1 | -1; // 1: cánh trái (bản lề mép trái), -1: cánh phải
  open: boolean;
  reduceMotion: boolean;
}) {
  const doorRef = useRef<THREE.Group>(null);
  const { width, y0, y1, thickness } = fridge.door;
  const doorH = y1 - y0;
  const midY = (y0 + y1) / 2;
  const frameW = 0.05;
  const z = thickness / 2;
  // Tâm cánh nằm phía trong bản lề: cánh trái kéo sang +x, cánh phải sang -x.
  const cx = (side * width) / 2;

  useFrame((_, dt) => {
    if (!doorRef.current) return;
    const target = open ? -side * fridge.doorOpenRad : 0;
    if (reduceMotion) {
      doorRef.current.rotation.y = target;
      return;
    }
    doorRef.current.rotation.y = THREE.MathUtils.damp(
      doorRef.current.rotation.y,
      target,
      DAMP_LAMBDA,
      dt
    );
  });

  return (
    <group
      ref={doorRef}
      position={[
        side === 1 ? fridge.hinge.left : fridge.hinge.right,
        0,
        fridge.hinge.z,
      ]}
    >
      <mesh
        geometry={roundedBox([frameW, doorH, thickness])}
        position={[side * (frameW / 2), midY, z]}
      >
        <meshStandardMaterial color={FRIDGE_TRIM_COLOR} {...STEEL_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([frameW, doorH, thickness])}
        position={[side * (width - frameW / 2), midY, z]}
      >
        <meshStandardMaterial color={FRIDGE_TRIM_COLOR} {...STEEL_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([width - frameW * 2, frameW, thickness])}
        position={[cx, y1 - frameW / 2, z]}
      >
        <meshStandardMaterial color={FRIDGE_TRIM_COLOR} {...STEEL_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([width - frameW * 2, frameW, thickness])}
        position={[cx, y0 + frameW / 2, z]}
      >
        <meshStandardMaterial color={FRIDGE_TRIM_COLOR} {...STEEL_LOOK} />
      </mesh>
      <mesh position={[cx, midY, z]}>
        <boxGeometry args={[width - frameW * 2, doorH - frameW * 2, 0.014]} />
        <meshStandardMaterial
          color="#DDF0F7"
          roughness={0.1}
          transparent
          opacity={0.25}
          depthWrite={false}
        />
      </mesh>
      {/* Tay nắm dọc ở mép giữa tủ */}
      <mesh
        geometry={roundedBox([0.022, 0.32, 0.028])}
        position={[side * (width - 0.05), midY, thickness + 0.018]}
      >
        <meshStandardMaterial color="#7C8894" {...STEEL_LOOK} />
      </mesh>
    </group>
  );
}

function FridgeMesh({
  fridge,
  open,
  reduceMotion,
}: {
  fridge: ColdLayout["fridge"];
  open: boolean;
  reduceMotion: boolean;
}) {
  const innerW = fridge.inner.x1 - fridge.inner.x0;
  const sideW = (fridge.width - innerW) / 2;
  const backD = fridge.inner.z0 - (fridge.z - fridge.depth / 2);
  const bodyH = fridge.innerTop - fridge.plinth;
  const bodyCenterY = fridge.plinth + bodyH / 2;
  const roofH = fridge.height - fridge.innerTop;
  const front = fridge.z + fridge.depth / 2;
  const shelfDepth = fridge.inner.z1 - fridge.inner.z0 - 0.02;
  const shelfZ = (fridge.inner.z0 + fridge.inner.z1) / 2;

  return (
    <group>
      {/* Vỏ đặc (chân, hộp đèn, vách hông) chặn tia; lòng tủ và kệ kính để tia đi qua tới món */}
      <group userData={{ block: true }}>
        {/* Chân máy nén + lưới tản nhiệt */}
        <mesh
          geometry={roundedBox([fridge.width, fridge.plinth, fridge.depth])}
          position={[fridge.x, fridge.plinth / 2, fridge.z]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh position={[fridge.x, fridge.plinth * 0.4, front + 0.002]}>
          <boxGeometry
            args={[fridge.width * 0.8, fridge.plinth * 0.45, 0.004]}
          />
          <meshStandardMaterial color="#9AA6B2" roughness={0.6} />
        </mesh>
        {/* Hộp đèn trên nóc, dải màu chủ đề */}
        <mesh
          geometry={roundedBox([fridge.width, roofH, fridge.depth])}
          position={[fridge.x, fridge.innerTop + roofH / 2, fridge.z]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh position={[fridge.x, fridge.innerTop + roofH / 2, front + 0.002]}>
          <boxGeometry args={[fridge.width * 0.9, roofH * 0.55, 0.004]} />
          <meshStandardMaterial
            color="#8FD6C4"
            emissive="#8FD6C4"
            emissiveIntensity={0.35}
            roughness={0.4}
          />
        </mesh>
        <mesh
          geometry={roundedBox([sideW, bodyH, fridge.depth])}
          position={[fridge.inner.x0 - sideW / 2, bodyCenterY, fridge.z]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
        <mesh
          geometry={roundedBox([sideW, bodyH, fridge.depth])}
          position={[fridge.inner.x1 + sideW / 2, bodyCenterY, fridge.z]}
        >
          <meshStandardMaterial color={FRIDGE_SHELL_COLOR} {...PLASTIC_LOOK} />
        </mesh>
      </group>
      <mesh
        geometry={roundedBox([innerW, bodyH, backD])}
        position={[fridge.x, bodyCenterY, fridge.inner.z0 - backD / 2]}
      >
        <meshStandardMaterial color={FRIDGE_INNER_COLOR} roughness={0.4} />
      </mesh>

      {/* Kệ kính mỏng (kệ 0 là đáy lòng tủ) */}
      {fridge.shelfY.map((sy) => (
        <mesh key={sy} position={[fridge.x, sy - 0.01, shelfZ]}>
          <boxGeometry args={[innerW, 0.02, shelfDepth]} />
          <meshStandardMaterial
            color="#D8EEF5"
            roughness={0.15}
            transparent
            opacity={0.6}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Hai cánh kính chung một vùng chạm: chạm cánh nào cũng mở/đóng cả tủ */}
      <group userData={{ pick: FRIDGE_DOOR_TARGET }}>
        <FridgeDoor
          fridge={fridge}
          side={1}
          open={open}
          reduceMotion={reduceMotion}
        />
        <FridgeDoor
          fridge={fridge}
          side={-1}
          open={open}
          reduceMotion={reduceMotion}
        />
      </group>
    </group>
  );
}

function ColdShapeMesh({ slot }: { slot: ColdSlot }) {
  const color = INGREDIENT_COLOR[slot.item];
  const { w, h, d } = slot;

  switch (slot.shape) {
    case "tray":
      return (
        <group>
          <mesh geometry={roundedBox([w, 0.05, d])} position={[0, 0.025, 0]}>
            <meshStandardMaterial color={METAL_COLOR} {...STEEL_LOOK} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <boxGeometry args={[w - 0.02, 0.01, d - 0.02]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        </group>
      );
    case "box":
    case "smallBox":
      return (
        <group>
          <mesh
            geometry={roundedBox([w * 0.82, h * 0.72, d * 0.82])}
            position={[0, h * 0.42, 0]}
          >
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
          <mesh position={[0, h * 0.45, 0]}>
            <boxGeometry args={[w, h * 0.9, d]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.2}
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh
            geometry={roundedBox([w * 1.04, h * 0.1, d * 1.04])}
            position={[0, h * 0.95, 0]}
          >
            <meshStandardMaterial color="#F5F2EC" roughness={0.3} />
          </mesh>
        </group>
      );
    case "can":
      return (
        <group>
          <mesh position={[0, 0.048, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.096, 16]} />
            <meshStandardMaterial color="#F2E6C9" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.051, 0.051, 0.036, 16]} />
            <meshStandardMaterial color={color} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.097, 0]}>
            <cylinderGeometry args={[0.048, 0.05, 0.006, 16]} />
            <meshStandardMaterial color={METAL_COLOR} {...STEEL_LOOK} />
          </mesh>
        </group>
      );
    case "bottle":
      return (
        <group>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.18, 16]} />
            <meshStandardMaterial color={color} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.018, 0.042, 0.04, 16]} />
            <meshStandardMaterial color={color} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.02, 16]} />
            <meshStandardMaterial color="#F5F2EC" roughness={0.35} />
          </mesh>
        </group>
      );
    case "jar":
      return (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.2, 16]} />
            <meshStandardMaterial color={color} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.24, 16]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.15}
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.065, 0.068, 0.02, 16]} />
            <meshStandardMaterial color="#F5F2EC" roughness={0.35} />
          </mesh>
        </group>
      );
    case "handleJug":
      return (
        <group>
          <mesh
            geometry={roundedBox([0.13, 0.21, 0.11])}
            position={[-0.015, 0.11, 0]}
          >
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          <mesh position={[-0.015, 0.12, 0]}>
            <boxGeometry args={[0.145, 0.24, 0.13]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.2}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[-0.025, 0.26, 0]}>
            <cylinderGeometry args={[0.022, 0.024, 0.03, 16]} />
            <meshStandardMaterial color="#3F7FBF" roughness={0.35} />
          </mesh>
          <mesh position={[0.058, 0.14, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.045, 0.012, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#E8EEF5" roughness={0.3} />
          </mesh>
        </group>
      );
    case "bigJug":
      return (
        <group>
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.084, 0.078, 0.24, 16]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.145, 0]}>
            <cylinderGeometry args={[0.095, 0.088, 0.29, 16]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.15}
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.292, 0]}>
            <cylinderGeometry args={[0.096, 0.096, 0.016, 16]} />
            <meshStandardMaterial color="#E8EEF2" roughness={0.3} />
          </mesh>
          <mesh position={[0.09, 0.16, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.055, 0.012, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#E8EEF2" roughness={0.3} />
          </mesh>
          <mesh
            geometry={roundedBox([0.035, 0.035, 0.03])}
            position={[-0.095, 0.27, 0]}
            rotation={[0, 0, 0.4]}
          >
            <meshStandardMaterial color="#E8EEF2" roughness={0.3} />
          </mesh>
        </group>
      );
    case "steel":
      return (
        <group>
          <mesh position={[0, 0.115, 0]}>
            <cylinderGeometry args={[0.058, 0.065, 0.23, 16]} />
            <meshStandardMaterial color={METAL_COLOR} {...STEEL_LOOK} />
          </mesh>
          <mesh position={[0, 0.235, 0]}>
            <cylinderGeometry args={[0.055, 0.058, 0.012, 16]} />
            <meshStandardMaterial color="#B8C2CC" {...STEEL_LOOK} />
          </mesh>
          <mesh position={[0.06, 0.125, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.045, 0.01, 8, 16, Math.PI]} />
            <meshStandardMaterial color={METAL_COLOR} {...STEEL_LOOK} />
          </mesh>
          <mesh
            geometry={roundedBox([0.03, 0.03, 0.024])}
            position={[-0.062, 0.21, 0]}
            rotation={[0, 0, 0.45]}
          >
            <meshStandardMaterial color={METAL_COLOR} {...STEEL_LOOK} />
          </mesh>
        </group>
      );
    case "tub":
      return (
        <group>
          <mesh position={[0, 0.052, 0]}>
            <cylinderGeometry args={[0.1, 0.09, 0.104, 16]} />
            <meshStandardMaterial color="#F5EFE4" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.112, 0]}>
            <cylinderGeometry args={[0.104, 0.104, 0.016, 16]} />
            <meshStandardMaterial color={color} roughness={0.35} />
          </mesh>
        </group>
      );
  }
}

/** Món được chạm nhấc lên + nhích về phía camera (khu lạnh, tủ trà). */
export function Lift({
  lifted,
  height = 0.08,
  reduceMotion,
  children,
}: {
  lifted: boolean;
  height?: number;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const liftRef = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    if (!liftRef.current) return;
    const targetY = lifted ? height : 0;
    const targetZ = lifted ? 0.06 : 0;
    if (reduceMotion) {
      liftRef.current.position.y = targetY;
      liftRef.current.position.z = targetZ;
      return;
    }
    liftRef.current.position.y = THREE.MathUtils.damp(
      liftRef.current.position.y,
      targetY,
      DAMP_LAMBDA,
      dt
    );
    liftRef.current.position.z = THREE.MathUtils.damp(
      liftRef.current.position.z,
      targetZ,
      DAMP_LAMBDA,
      dt
    );
  });

  // Tách group động riêng để React re-render không đặt lại vị trí đang nhấc
  return <group ref={liftRef}>{children}</group>;
}

function ColdItem({
  slot,
  lifted,
  reduceMotion,
}: {
  slot: ColdSlot;
  lifted: boolean;
  reduceMotion: boolean;
}) {
  const pick = useMemo<PickTarget>(
    () => ({ kind: "item", item: slot.item }),
    [slot.item]
  );

  return (
    <group position={[slot.x, slot.y, slot.z]} userData={{ pick }}>
      <Lift
        lifted={lifted}
        height={slot.station === "tu_dong" ? FREEZER_LIFT : undefined}
        reduceMotion={reduceMotion}
      >
        <ColdShapeMesh slot={slot} />
      </Lift>
      {/* Vùng chạm vô hình cả ô kệ (raycast vẫn trúng mesh ẩn), món nhỏ vẫn chạm được bằng ngón tay */}
      <mesh position={[0, slot.hit.h / 2, 0]} visible={false}>
        <boxGeometry args={[slot.hit.w, slot.hit.h, slot.hit.d]} />
      </mesh>
    </group>
  );
}

export function Cold3D({ isOpen, lifted, reduceMotion }: Cold3DProps) {
  const layout = useMemo(() => coldLayout(), []);
  const freezerOpen = isOpen(FREEZER_DOOR_TARGET);
  const shadows = useMemo(() => coldShadows(layout), [layout]);

  return (
    <group>
      <Shadows spots={shadows} />
      <FreezerMesh
        freezer={layout.freezer}
        open={freezerOpen}
        reduceMotion={reduceMotion}
      />
      <FridgeMesh
        fridge={layout.fridge}
        open={isOpen(FRIDGE_DOOR_TARGET)}
        reduceMotion={reduceMotion}
      />

      {layout.items.map((slot) => (
        <ColdItem
          key={slot.item}
          slot={slot}
          lifted={
            lifted === slot.item || (slot.station === "tu_dong" && freezerOpen)
          }
          reduceMotion={reduceMotion}
        />
      ))}
    </group>
  );
}
