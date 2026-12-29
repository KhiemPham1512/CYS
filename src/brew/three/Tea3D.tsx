import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { PerformedStep } from "../engine/types";
import { Lift } from "./Cold3D";
import {
  PLASTIC_LOOK,
  roundedBox,
  STEEL_LOOK,
  stoneTexture,
  teaShadows,
} from "./look";
import { glassTapDoor, type PickTarget, type TeaDoor } from "./pick";
import { Pitcher3D } from "./Pitcher3D";
import { Shadows } from "./Room3D";
import { teaLayout, type TeaBucket, type TeaLayout } from "./tea";

export type Tea3DProps = {
  isOpen: (t: PickTarget) => boolean;
  lifted?: IngredientId;
  pitcher: readonly PerformedStep[];
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;
const SHELL = "#C9CED3";
const SHELL_INNER = "#E3E7EA";
const RIM = "#4F555B";
const STEEL = "#B8BEC4";
const COUNTER_BODY = "#D8C8B8";
const SEALER_RED = "#D9544A";

const SEALER_TARGET: PickTarget = { kind: "sealer" };
const DOOR_TARGET: Record<TeaDoor, PickTarget> = {
  cua_tu_tra_trai: { kind: "teaDoor", door: "cua_tu_tra_trai" },
  cua_tu_tra_phai: { kind: "teaDoor", door: "cua_tu_tra_phai" },
};

function Chest({ c }: { c: TeaLayout["chest"] }) {
  const wallH = c.height - c.floorY;
  const wallY = c.floorY + wallH / 2;
  const sideX = (c.width - c.wall) / 2;
  const endZ = (c.depth - c.wall) / 2;
  return (
    <group position={[c.x, 0, c.z]} userData={{ block: true }}>
      <mesh
        geometry={roundedBox([c.width, c.floorY, c.depth])}
        position={[0, c.floorY / 2, 0]}
      >
        <meshStandardMaterial color={SHELL} {...STEEL_LOOK} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([c.wall, wallH, c.depth])}
          key={`x${k}`}
          position={[k * sideX, wallY, 0]}
        >
          <meshStandardMaterial color={SHELL_INNER} roughness={0.5} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([c.width - c.wall * 2, wallH, c.wall])}
          key={`z${k}`}
          position={[0, wallY, k * endZ]}
        >
          <meshStandardMaterial color={SHELL_INNER} roughness={0.5} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([c.width, 0.02, c.wall + 0.02])}
          key={`rz${k}`}
          position={[0, c.height + 0.01, k * endZ]}
        >
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([c.wall + 0.02, 0.02, c.depth])}
          key={`rx${k}`}
          position={[k * sideX, c.height + 0.01, 0]}
        >
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, c.height - 0.05, -endZ + c.wall / 2 + 0.01]}>
        <boxGeometry args={[c.width * 0.5, 0.025, 0.02]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#FFFDE8"
          emissiveIntensity={0.8}
        />
      </mesh>
    </group>
  );
}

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
      <mesh>
        <boxGeometry args={[half + 0.04, 0.012, depth]} />
        <meshStandardMaterial
          color="#DDEFF5"
          transparent
          opacity={0.28}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([half + 0.04, 0.02, 0.03])}
          key={`fz${k}`}
          position={[0, 0.004, (k * (depth - 0.03)) / 2]}
        >
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh
          geometry={roundedBox([0.03, 0.02, depth])}
          key={`fx${k}`}
          position={[(k * (half + 0.01)) / 2, 0.004, 0]}
        >
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      <mesh
        geometry={roundedBox([0.05, 0.03, depth * 0.45])}
        position={[(left ? -1 : 1) * (half / 2 - 0.06), 0.022, 0]}
        userData={{ pick: target }}
      >
        <meshStandardMaterial color="#2F3438" roughness={0.4} />
      </mesh>
    </group>
  );
}

function Bucket({
  b,
  lifted,
  reduceMotion,
}: {
  b: TeaBucket;
  lifted: boolean;
  reduceMotion: boolean;
}) {
  const pick = useMemo<PickTarget>(
    () => ({ kind: "item", item: b.item }),
    [b.item]
  );
  const { r, h } = b;
  const jugR = r * 0.42;
  return (
    <group position={[b.x, b.y, b.z]} userData={{ pick }}>
      <Lift lifted={lifted} reduceMotion={reduceMotion}>
        <mesh position={[0, h / 2, 0]}>
          <cylinderGeometry args={[r, r * 0.94, h, 20, 1, true]} />
          <meshStandardMaterial
            color={STEEL}
            {...STEEL_LOOK}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, h * 0.82, 0]}>
          <cylinderGeometry args={[r * 0.97, r * 0.97, 0.01, 20]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR[b.item]}
            roughness={0.3}
          />
        </mesh>
        <group position={[r * 0.3, h * 0.82, r * 0.15]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[jugR, jugR * 0.9, 0.1, 14, 1, true]} />
            <meshStandardMaterial
              color="#FFFFFF"
              transparent
              opacity={0.5}
              roughness={0.1}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh
            position={[jugR + 0.025, 0.06, jugR * 0.6]}
            rotation={[0, -0.6, 0]}
          >
            <boxGeometry args={[0.07, 0.012, 0.02]} />
            <meshStandardMaterial color="#F2F7FA" transparent opacity={0.8} />
          </mesh>
        </group>
      </Lift>
      <mesh position={[0, h / 2, 0]} visible={false}>
        <boxGeometry args={[b.hit.w, h, b.hit.d]} />
      </mesh>
    </group>
  );
}

function Sealer({ m }: { m: TeaLayout["sealer"] }) {
  const colH = m.h - 0.06 - 0.12;
  return (
    <group position={[m.x, m.y, m.z]} userData={{ pick: SEALER_TARGET }}>
      <mesh geometry={roundedBox([m.w, 0.06, m.d])} position={[0, 0.03, 0]}>
        <meshStandardMaterial color="#EDE7DE" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.07, m.d * 0.12]}>
        <cylinderGeometry args={[0.1, 0.1, 0.02, 16]} />
        <meshStandardMaterial color="#8D9298" {...STEEL_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([m.w * 0.8, colH, 0.1])}
        position={[0, 0.06 + colH / 2, -m.d / 2 + 0.05]}
      >
        <meshStandardMaterial color={SEALER_RED} {...PLASTIC_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([m.w, 0.12, m.d * 0.8])}
        position={[0, m.h - 0.06, -m.d * 0.05]}
      >
        <meshStandardMaterial color={SEALER_RED} {...PLASTIC_LOOK} />
      </mesh>
      <mesh
        geometry={roundedBox([0.03, 0.03, 0.24])}
        position={[m.w / 2 + 0.02, m.h - 0.05, 0.06]}
      >
        <meshStandardMaterial color="#4A4F55" roughness={0.4} />
      </mesh>
      <mesh position={[0, m.h / 2, 0]} visible={false}>
        <boxGeometry args={[m.w + 0.04, m.h, m.d]} />
      </mesh>
    </group>
  );
}

export function Tea3D({ isOpen, lifted, pitcher, reduceMotion }: Tea3DProps) {
  const layout = useMemo(() => teaLayout(), []);
  const { chest, counter } = layout;
  const shadows = useMemo(() => teaShadows(layout), [layout]);
  return (
    <group>
      <Shadows spots={shadows} />
      <Chest c={chest} />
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
      {layout.buckets.map((b) => (
        <Bucket
          key={b.item}
          b={b}
          lifted={lifted === b.item}
          reduceMotion={reduceMotion}
        />
      ))}
      <group position={[counter.x, 0, counter.z]} userData={{ block: true }}>
        <mesh
          geometry={roundedBox([counter.width, 0.88, counter.depth])}
          position={[0, 0.44, 0]}
        >
          <meshStandardMaterial color={COUNTER_BODY} roughness={0.6} />
        </mesh>
        <mesh
          geometry={roundedBox([counter.width, 0.02, counter.depth])}
          position={[0, 0.89, 0]}
        >
          <meshStandardMaterial map={stoneTexture()} roughness={0.3} />
        </mesh>
      </group>
      <Pitcher3D p={layout.pitcher} steps={pitcher} />
      <Sealer m={layout.sealer} />
    </group>
  );
}
