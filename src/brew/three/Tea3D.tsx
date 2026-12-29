import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import type { PerformedStep } from "../engine/types";
import { Lift } from "./Cold3D";
import { teaShadows } from "./look";
import { Model3D } from "./Model3D";
import { glassTapDoor, type PickTarget, type TeaDoor } from "./pick";
import { Pitcher3D } from "./Pitcher3D";
import { Shadows } from "./Room3D";
import { teaLayout, type TeaBucket, type TeaLayout } from "./tea";
import {
  bucketModel,
  chestModel,
  glassDoorModel,
  sealerModel,
  teaTableModel,
} from "./teaProps";

export type Tea3DProps = {
  isOpen: (t: PickTarget) => boolean;
  lifted?: IngredientId;
  pitcher: readonly PerformedStep[];
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;

const SEALER_TARGET: PickTarget = { kind: "sealer" };
const DOOR_TARGET: Record<TeaDoor, PickTarget> = {
  cua_tu_tra_trai: { kind: "teaDoor", door: "cua_tu_tra_trai" },
  cua_tu_tra_phai: { kind: "teaDoor", door: "cua_tu_tra_phai" },
};

function GlassDoor({
  c,
  door,
  open,
  tapDoor,
  reduceMotion,
}: {
  c: TeaLayout["chest"];
  door: TeaDoor;
  open: boolean;
  tapDoor: TeaDoor;
  reduceMotion: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const left = door === "cua_tu_tra_trai";
  const half = (c.inner.x1 - c.inner.x0) / 2;
  const homeX = c.x + (left ? -half / 2 : half / 2);
  const openX = homeX + (left ? half : -half);
  const y = c.glassY[left ? 0 : 1];
  const depth = c.inner.z1 - c.inner.z0 + 0.04;
  const target = DOOR_TARGET[door];

  useFrame((_, dt) => {
    if (!ref.current) return;
    const to = open ? openX : homeX;
    ref.current.position.x = reduceMotion
      ? to
      : THREE.MathUtils.damp(ref.current.position.x, to, DAMP_LAMBDA, dt);
  });

  return (
    <group
      ref={ref}
      position={[homeX, y, c.z]}
      userData={open ? {} : { pick: DOOR_TARGET[tapDoor] }}
    >
      <Model3D
        of={glassDoorModel(
          half + 0.04,
          depth,
          (left ? -1 : 1) * (half / 2 - 0.06)
        )}
      />
      <mesh
        position={[(left ? -1 : 1) * (half / 2 - 0.06), 0.022, 0]}
        userData={{ pick: target }}
        visible={false}
      >
        <boxGeometry args={[0.05, 0.03, depth * 0.45]} />
      </mesh>
    </group>
  );
}

function Bucket({
  b,
  index,
  lifted,
  reduceMotion,
}: {
  b: TeaBucket;
  index: number;
  lifted: boolean;
  reduceMotion: boolean;
}) {
  const pick = useMemo<PickTarget>(
    () => ({ kind: "item", item: b.item }),
    [b.item]
  );
  return (
    <group position={[b.x, b.y, b.z]} userData={{ pick }}>
      <Lift lifted={lifted} reduceMotion={reduceMotion}>
        <Model3D of={bucketModel(b, index)} />
      </Lift>
      <mesh position={[0, b.h / 2, 0]} visible={false}>
        <boxGeometry args={[b.hit.w, b.h, b.hit.d]} />
      </mesh>
    </group>
  );
}

export function Tea3D({ isOpen, lifted, pitcher, reduceMotion }: Tea3DProps) {
  const layout = useMemo(() => teaLayout(), []);
  const { chest, counter, sealer } = layout;
  const shadows = useMemo(() => teaShadows(layout), [layout]);
  return (
    <group>
      <Shadows spots={shadows} />
      <group position={[chest.x, 0, chest.z]} userData={{ block: true }}>
        <Model3D of={chestModel(chest)} />
      </group>
      {(["cua_tu_tra_trai", "cua_tu_tra_phai"] as const).map((door) => (
        <GlassDoor
          key={door}
          c={chest}
          door={door}
          open={isOpen(DOOR_TARGET[door])}
          tapDoor={glassTapDoor(door, (d) => isOpen(DOOR_TARGET[d]))}
          reduceMotion={reduceMotion}
        />
      ))}
      {layout.buckets.map((b, i) => (
        <Bucket
          key={b.item}
          b={b}
          index={i}
          lifted={lifted === b.item}
          reduceMotion={reduceMotion}
        />
      ))}
      <group position={[counter.x, 0, counter.z]} userData={{ block: true }}>
        <Model3D of={teaTableModel(counter)} />
      </group>
      <Pitcher3D p={layout.pitcher} steps={pitcher} />
      <group
        position={[sealer.x, sealer.y, sealer.z]}
        userData={{ pick: SEALER_TARGET }}
      >
        <Model3D of={sealerModel(sealer)} />
        <mesh position={[0, sealer.h / 2, 0]} visible={false}>
          <boxGeometry args={[sealer.w + 0.04, sealer.h, sealer.d]} />
        </mesh>
      </group>
    </group>
  );
}
