import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { coldLayout, type ColdSlot } from "./cold";
import {
  coldItemModel,
  freezerLidModel,
  freezerModel,
  fridgeDoorModel,
  fridgeModel,
  shelvesModel,
} from "./coldProps";
import { useLidSwing } from "./lid";
import { coldShadows, STEEL_LOOK, WET_LOOK } from "./look";
import { Model3D } from "./Model3D";
import { bodyData, type PickTarget } from "./pick";
import { PAN_FLOOR, panGeometry, toppingGeometry } from "./pieces";
import { STEEL } from "./props";
import { Shadows } from "./Room3D";

export type Cold3DProps = {
  isOpen: (t: PickTarget) => boolean;
  lifted?: IngredientId;
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;
const FREEZER_LIFT = 0.24;

const FRIDGE_DOOR_TARGET: PickTarget = { kind: "door", station: "tu_lanh" };
const FREEZER_DOOR_TARGET: PickTarget = { kind: "door", station: "tu_dong" };

function ColdShapeMesh({ slot }: { slot: ColdSlot }) {
  const { item, w, h, d } = slot;
  if (slot.shape !== "tray") return <Model3D of={coldItemModel(slot)} />;
  return (
    <group position={[0, h, 0]}>
      <mesh geometry={panGeometry(w, h, d)}>
        <meshStandardMaterial color={STEEL} {...STEEL_LOOK} />
      </mesh>
      <mesh
        geometry={toppingGeometry(item, w - 0.03, d - 0.03)}
        position={[0, PAN_FLOOR, 0]}
      >
        <meshStandardMaterial vertexColors {...WET_LOOK} />
      </mesh>
    </group>
  );
}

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
      <mesh position={[0, slot.hit.h / 2, 0]} visible={false}>
        <boxGeometry args={[slot.hit.w, slot.hit.h, slot.hit.d]} />
      </mesh>
    </group>
  );
}

export function Cold3D({ isOpen, lifted, reduceMotion }: Cold3DProps) {
  const layout = useMemo(() => coldLayout(), []);
  const { fridge, freezer } = layout;
  const freezerOpen = isOpen(FREEZER_DOOR_TARGET);
  const fridgeOpen = isOpen(FRIDGE_DOOR_TARGET);
  const doorRef = useLidSwing(
    fridgeOpen,
    reduceMotion,
    "y",
    fridge.doorOpenRad
  );
  const lidRef = useLidSwing(
    freezerOpen,
    reduceMotion,
    "x",
    freezer.lidOpenRad
  );
  const shadows = useMemo(() => coldShadows(layout), [layout]);

  return (
    <group>
      <Shadows spots={shadows} />
      <group
        position={[freezer.x, 0, freezer.z]}
        userData={{ pick: FREEZER_DOOR_TARGET }}
      >
        <Model3D of={freezerModel(freezer)} />
      </group>
      <group
        ref={lidRef}
        position={[freezer.x, freezer.height, freezer.hingeZ]}
        userData={{ pick: FREEZER_DOOR_TARGET }}
      >
        <Model3D of={freezerLidModel(freezer)} />
      </group>

      <group userData={bodyData(fridgeOpen, FRIDGE_DOOR_TARGET)}>
        <Model3D of={fridgeModel(fridge)} />
        <Model3D of={shelvesModel(fridge)} />
      </group>
      <group
        ref={doorRef}
        position={[fridge.hinge.x, 0, fridge.hinge.z]}
        userData={{ pick: FRIDGE_DOOR_TARGET }}
      >
        <Model3D of={fridgeDoorModel(fridge)} />
      </group>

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
