import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  DEFAULT_TOPPING_LAYOUT,
  type IngredientId,
} from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import type { PerformedStep } from "../engine/types";
import { itemsAt } from "../play/zones/logic";
import {
  benchLayout,
  COUNTER_Y,
  type BenchLayout,
  type TraySlot,
} from "./bench";
import {
  CLOTH_TOP,
  counterModel,
  counterTop,
  cupRackModel,
  iceLidModel,
  iceScoopModel,
  sauceBottleModel,
  sauceLidModel,
  shelfModel,
  socolaModel,
  trayLidModel,
  waterModel,
} from "./benchProps";
import { cupStackModel, STACK_COUNT } from "./cupShape";
import { lidData, useLidSwing } from "./lid";
import { benchShadows, brushedTexture, STEEL_LOOK, WET_LOOK } from "./look";
import { Model3D } from "./Model3D";
import type { PickTarget } from "./pick";
import { iceGeometry, PAN_FLOOR, panGeometry, toppingGeometry } from "./pieces";
import { Pitcher3D } from "./Pitcher3D";
import { ladleModel, STEEL } from "./props";
import { Shadows } from "./Room3D";

export type IceBench3DProps = {
  toppingLayout: readonly IngredientId[];
  isOpen: (t: PickTarget) => boolean;
  closable: boolean;
  glowSize?: Size;
  pitcher: readonly PerformedStep[];
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;
const SHELF_TOP = 0.015;

const SAUCE_TARGET: PickTarget = { kind: "station", station: "ngan_sot" };
const ICE_TARGET: PickTarget = { kind: "station", station: "thung_da" };
const ICE_LID_TARGET: PickTarget = { kind: "iceLid" };
const SOCOLA_TARGET: PickTarget = { kind: "socola" };
const CUP_RACK_TARGET: PickTarget = { kind: "cupRack" };
const WATER_TARGET: PickTarget = { kind: "item", item: "nuoc_loc" };
const CUP_STACK_TARGETS: Record<Size, PickTarget> = {
  M: { kind: "cupStack", size: "M" },
  L: { kind: "cupStack", size: "L" },
};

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
  const lidRef = useLidSwing(open, reduceMotion);
  const pick = useMemo<PickTarget>(
    () => ({ kind: "tray", index: slot.index }),
    [slot.index]
  );
  const lidPick = useMemo<PickTarget>(
    () => ({ kind: "trayLid", index: slot.index }),
    [slot.index]
  );

  return (
    <group position={[slot.x, COUNTER_Y, slot.z]}>
      <group userData={{ pick }}>
        <mesh geometry={panGeometry(0.32, 0.12, 0.19)}>
          <meshStandardMaterial color={STEEL} {...STEEL_LOOK} />
        </mesh>
        <mesh
          geometry={toppingGeometry(item, 0.29, 0.16)}
          position={[0, PAN_FLOOR, 0]}
        >
          <meshStandardMaterial vertexColors {...WET_LOOK} />
        </mesh>
        {open ? <Model3D of={ladleModel()} /> : null}
        <mesh position={[0, 0.002, 0]} visible={false}>
          <boxGeometry args={[0.37, 0.01, 0.235]} />
        </mesh>
      </group>
      <group
        ref={lidRef}
        position={[0, 0.016, -0.105]}
        userData={lidData(open, closable, pick, lidPick)}
      >
        <Model3D of={trayLidModel(item)} />
      </group>
    </group>
  );
}

function SauceWell({
  drawer,
  open,
  reduceMotion,
}: {
  drawer: BenchLayout["sauceDrawer"];
  open: boolean;
  reduceMotion: boolean;
}) {
  const lidRef = useLidSwing(open, reduceMotion, "z", drawer.openRad);
  const bottlesRef = useRef<THREE.Group>(null);
  const sauces = useMemo(() => itemsAt("ngan_sot"), []);

  useFrame((_, dt) => {
    if (!bottlesRef.current) return;
    const at = bottlesRef.current.position;
    const target = open ? drawer.bottleLiftY : 0;
    at.y = reduceMotion
      ? target
      : THREE.MathUtils.damp(at.y, target, DAMP_LAMBDA, dt);
  });

  return (
    <group
      position={[drawer.x, COUNTER_Y, 0.05]}
      userData={{ pick: SAUCE_TARGET }}
    >
      <group ref={lidRef} position={[-0.23, 0.016, 0]}>
        <Model3D of={sauceLidModel()} />
      </group>
      <mesh visible={false}>
        <boxGeometry args={[0.62, 0.02, 0.62]} />
      </mesh>
      <group ref={bottlesRef} position={[0, 0, 0]}>
        {sauces.map((id, i) => (
          <group
            key={id}
            position={[((i % 2) - 0.5) * 0.22, -0.28, i < 2 ? -0.13 : 0.14]}
            userData={open ? { pick: { kind: "item", item: id } } : {}}
          >
            <Model3D of={sauceBottleModel(id)} />
            {open ? (
              <mesh
                position={[((i % 2) - 0.5) * 0.04, 0.14, 0]}
                visible={false}
              >
                <boxGeometry args={[0.26, 0.28, 0.26]} />
              </mesh>
            ) : null}
          </group>
        ))}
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
  const lidRef = useLidSwing(open, reduceMotion);

  return (
    <group position={[x, COUNTER_Y, z]}>
      <group userData={{ pick: ICE_TARGET }}>
        <mesh geometry={iceGeometry(0.38, 0.38)} position={[0, -0.05, 0]}>
          <meshStandardMaterial vertexColors {...WET_LOOK} />
        </mesh>
        {open ? <Model3D of={iceScoopModel()} /> : null}
        <mesh position={[0, 0.03, 0]} visible={false}>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
        </mesh>
      </group>
      <group
        ref={lidRef}
        position={[0, 0.022, -0.215]}
        userData={lidData(open, closable, ICE_TARGET, ICE_LID_TARGET)}
      >
        <Model3D of={iceLidModel()} />
      </group>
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
  const shadows = useMemo(() => benchShadows(layout), [layout]);
  const top = useMemo(() => counterTop(layout), [layout]);
  const { socola, water, cupRack } = layout;

  return (
    <group>
      <Model3D of={counterModel(layout)} />
      <mesh geometry={top} position={[0, COUNTER_Y - 0.04, 0]}>
        <meshStandardMaterial
          color={STEEL}
          map={brushedTexture()}
          {...STEEL_LOOK}
        />
      </mesh>
      <Model3D of={shelfModel(layout)} />
      <Shadows spots={shadows} />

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

      <SauceWell
        drawer={layout.sauceDrawer}
        open={isOpen(SAUCE_TARGET)}
        reduceMotion={reduceMotion}
      />

      <IceBinMesh
        x={layout.iceBin.x}
        z={layout.iceBin.z}
        open={isOpen(ICE_TARGET)}
        closable={closable}
        reduceMotion={reduceMotion}
      />

      <group
        position={[cupRack.x, cupRack.y, cupRack.z]}
        userData={{ pick: CUP_RACK_TARGET }}
      >
        <Model3D of={cupRackModel()} />
        <mesh position={[0, 0.09, 0]} visible={false}>
          <boxGeometry args={[0.36, 0.22, 0.24]} />
        </mesh>
      </group>

      {(["M", "L"] as const).map((size) => {
        const { x, y, z } = layout.cupStacks[size];
        return (
          <group
            key={size}
            position={[x, y + SHELF_TOP + CLOTH_TOP, z]}
            userData={{ pick: CUP_STACK_TARGETS[size] }}
          >
            <Model3D
              of={cupStackModel(size, STACK_COUNT[size])}
              glow={glowSize === size}
            />
          </group>
        );
      })}

      <Pitcher3D p={layout.pitcher} steps={pitcher} />

      <group
        position={[water.x, water.y + SHELF_TOP, water.z]}
        userData={{ pick: WATER_TARGET }}
      >
        <Model3D of={waterModel(water)} />
        <mesh position={[0, 0.17, 0]} visible={false}>
          <boxGeometry args={[0.28, 0.36, 0.2]} />
        </mesh>
      </group>

      <group
        position={[socola.x, socola.y + SHELF_TOP, socola.z]}
        userData={{ pick: SOCOLA_TARGET }}
      >
        <Model3D of={socolaModel()} />
      </group>
    </group>
  );
}
