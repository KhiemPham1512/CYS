import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import { COUNTER_Y } from "./bench";
import { lidData } from "./IceBench3D";
import { MeasureCup3D } from "./MeasureCup3D";
import { pearlLayout, type PearlSlot } from "./pearl";
import type { PickTarget } from "./pick";
import { PEARL_Z } from "./rig";

const STEEL = "#CDD4DA";
const STEEL_DARK = "#A9B3BC";
const STEEL_LIGHT = "#E6EAED";
const NAVY = "#2F4A7A";
const NAVY_LIGHT = "#8FA6C9";
const TABLE_BODY = "#AEB8C1";
const TABLE_TOP = "#B4C3CE";
const LID_OPEN_RAD = -1.9;
const DAMP_LAMBDA = 10;

const FIVE_COLORS = ["#E86FA0", "#F2C14E", "#7DBE6A", "#5AA9D6", "#F4F0E6"];
const pieceColor = (item: IngredientId, i: number) =>
  item === "tc_ngu_sac"
    ? FIVE_COLORS[i % FIVE_COLORS.length]
    : INGREDIENT_COLOR[item];

const PIECES: readonly (readonly [number, number])[] = [
  [-0.09, -0.06],
  [0, -0.08],
  [0.09, -0.05],
  [-0.05, 0.01],
  [0.045, 0.02],
  [-0.1, 0.07],
  [0.01, 0.085],
  [0.1, 0.07],
];

function Pieces({ item, y }: { item: IngredientId; y: number }) {
  return (
    <group position={[0, y, 0]}>
      {PIECES.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.008, z]} rotation={[0, i * 0.7, 0]}>
          {item === "banh_vuong" ? (
            <boxGeometry args={[0.048, 0.03, 0.048]} />
          ) : (
            <sphereGeometry args={[0.027, 10, 8]} />
          )}
          <meshStandardMaterial color={pieceColor(item, i)} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function Sticker({ item, y, z }: { item: IngredientId; y: number; z: number }) {
  const square = item === "banh_vuong";
  const dots = square ? 1 : item === "tc_ngu_sac" ? 5 : 3;
  const step = 0.03;
  return (
    <group position={[0, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <planeGeometry args={[0.17, 0.056]} />
        <meshBasicMaterial color="#FFFFFF" />
      </mesh>
      {Array.from({ length: dots }, (_, i) => (
        <mesh key={i} position={[(i - (dots - 1) / 2) * step, 0, 0.002]}>
          {square ? (
            <planeGeometry args={[0.036, 0.036]} />
          ) : (
            <circleGeometry args={[0.0125, 14]} />
          )}
          <meshBasicMaterial
            color={item === "tc_cu_nang" ? "#D9C9A3" : pieceColor(item, i)}
          />
        </mesh>
      ))}
    </group>
  );
}

type SlotProps = {
  slot: PearlSlot;
  open: boolean;
  closable: boolean;
  reduceMotion: boolean;
};

function PearlSlotMesh({ slot, open, closable, reduceMotion }: SlotProps) {
  const lidRef = useRef<THREE.Group>(null);
  const { item, w, h, d } = slot;
  const pot = slot.shape === "pot";
  const lidY = pot ? 0.2 : 0.085;
  const [pick, lidPick] = useMemo<[PickTarget, PickTarget]>(
    () => [
      { kind: "pearl", item },
      { kind: "pearlLid", item },
    ],
    [item]
  );

  useFrame((_, dt) => {
    if (!lidRef.current) return;
    const target = open ? LID_OPEN_RAD : 0;
    lidRef.current.rotation.x = reduceMotion
      ? target
      : THREE.MathUtils.damp(
          lidRef.current.rotation.x,
          target,
          DAMP_LAMBDA,
          dt
        );
  });

  return (
    <group position={[slot.x, COUNTER_Y, slot.z]}>
      <group userData={{ pick }}>
        {pot ? <PotBody item={item} /> : <TrayBody item={item} w={w} d={d} />}
        {open ? <Pieces item={item} y={lidY} /> : null}
        <mesh position={[0, h / 2, 0]} visible={false}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      </group>
      <group
        ref={lidRef}
        position={[0, lidY, -d / 2]}
        userData={lidData(open, closable, pick, lidPick)}
      >
        <group position={[0, 0, d / 2]}>
          {pot ? <PotLid item={item} /> : <TrayLid item={item} w={w} d={d} />}
        </group>
      </group>
    </group>
  );
}

function PotBody({ item }: { item: IngredientId }) {
  return (
    <>
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.195, 0.18, 0.19, 28]} />
        <meshStandardMaterial color={STEEL} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.192, 0]}>
        <cylinderGeometry args={[0.172, 0.172, 0.006, 28]} />
        <meshStandardMaterial color={INGREDIENT_COLOR[item]} roughness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.202, 0.15, 0]}>
          <boxGeometry args={[0.03, 0.04, 0.09]} />
          <meshStandardMaterial color={NAVY} roughness={0.5} />
        </mesh>
      ))}
    </>
  );
}

function PotLid({ item }: { item: IngredientId }) {
  return (
    <>
      <mesh position={[0, 0.022, 0]}>
        <cylinderGeometry args={[0.2, 0.208, 0.044, 28]} />
        <meshStandardMaterial color={NAVY} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.044, 0]} scale={[1, 0.24, 1]}>
        <sphereGeometry args={[0.2, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={NAVY} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.012, 0.205]}>
        <boxGeometry args={[0.085, 0.036, 0.02]} />
        <meshStandardMaterial color="#F4F6F8" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.088, -0.05]} rotation={[-0.06, 0, 0]}>
        <boxGeometry args={[0.13, 0.008, 0.08]} />
        <meshStandardMaterial color={NAVY_LIGHT} roughness={0.5} />
      </mesh>
      <Sticker item={item} y={0.096} z={0.05} />
    </>
  );
}

type TrayPart = { item: IngredientId; w: number; d: number };

function TrayBody({ item, w, d }: TrayPart) {
  return (
    <>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[w * 0.88, 0.08, d * 0.86]} />
        <meshStandardMaterial color={STEEL_DARK} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.078, 0]}>
        <boxGeometry args={[w * 0.96, 0.008, d * 0.96]} />
        <meshStandardMaterial color={STEEL} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.082, 0]}>
        <boxGeometry args={[w * 0.8, 0.006, d * 0.76]} />
        <meshStandardMaterial color={INGREDIENT_COLOR[item]} roughness={0.4} />
      </mesh>
    </>
  );
}

function TrayLid({ item, w, d }: TrayPart) {
  return (
    <>
      <mesh position={[0, 0.008, 0]}>
        <boxGeometry args={[w * 0.98, 0.012, d * 0.98]} />
        <meshStandardMaterial color={STEEL} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.016, 0]}>
        <boxGeometry args={[w * 0.84, 0.006, d * 0.82]} />
        <meshStandardMaterial color={STEEL_LIGHT} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.02, -0.035]}>
        <cylinderGeometry args={[0.078, 0.078, 0.003, 24]} />
        <meshStandardMaterial color={STEEL_DARK} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.03, -0.035]}>
        <boxGeometry args={[0.15, 0.014, 0.02]} />
        <meshStandardMaterial color={STEEL_LIGHT} roughness={0.3} />
      </mesh>
      <Sticker item={item} y={0.022} z={0.082} />
    </>
  );
}

const LADLE_COLOR: Partial<Record<IngredientId, string>> = {
  tc_cu_nang: "#F1E8D2",
  tc_duong_den: "#8A4B2B",
};

export function Pearl3D({
  isOpen,
  closable,
  reduceMotion,
}: {
  isOpen: (t: PickTarget) => boolean;
  closable: boolean;
  reduceMotion: boolean;
}) {
  const { table, slots, ladles } = useMemo(pearlLayout, []);
  return (
    <group position={[0, 0, PEARL_Z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[table.width - 0.06, 0.86, table.depth - 0.06]} />
        <meshStandardMaterial color={TABLE_BODY} roughness={0.5} />
      </mesh>
      <mesh position={[0, COUNTER_Y - 0.02, 0]}>
        <boxGeometry args={[table.width, 0.04, table.depth]} />
        <meshStandardMaterial color={TABLE_TOP} roughness={0.35} />
      </mesh>
      {slots.map((slot) => (
        <PearlSlotMesh
          key={slot.item}
          slot={slot}
          open={isOpen({ kind: "pearl", item: slot.item })}
          closable={closable}
          reduceMotion={reduceMotion}
        />
      ))}
      {ladles.map((l) => (
        <group key={l.item} position={[l.x, COUNTER_Y, l.z]}>
          <MeasureCup3D
            r={0.075}
            h={0.16}
            fill={0.55}
            color={INGREDIENT_COLOR[l.item]}
          />
          <mesh position={[0.02, 0.17, -0.02]} rotation={[-0.25, 0, -0.2]}>
            <boxGeometry args={[0.022, 0.24, 0.01]} />
            <meshStandardMaterial color={LADLE_COLOR[l.item]} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
