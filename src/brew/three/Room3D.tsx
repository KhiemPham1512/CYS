import { useThree } from "@react-three/fiber/native";
import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { modelOf } from "./kit";
import {
  roomTexture,
  shadowGeometry,
  shadowTexture,
  type ShadowSpot,
} from "./look";
import { Model3D } from "./Model3D";
import { PEARL_Z } from "./rig";

const WALL_W = 13;
const WALL_H = 3.4;
const BLUE_TOP = 1.58;
const PANEL_W = 1.3;
const TILE = 0.6;
const BENCH_WALL_Z = -0.8;
const PEARL_WALL_Z = PEARL_Z + 1;
const SHADOW_OPACITY = 0.36;

const throughTap = () => null;

export function Shadows({ spots }: { spots: readonly ShadowSpot[] }) {
  const geometry = useMemo(() => shadowGeometry(spots), [spots]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} raycast={throughTap} renderOrder={-1}>
      <meshBasicMaterial
        map={shadowTexture()}
        transparent
        opacity={SHADOW_OPACITY}
        depthWrite={false}
      />
    </mesh>
  );
}

const roomModel = () =>
  modelOf("phong", (k) => {
    for (const [z, face] of [
      [BENCH_WALL_Z, 1],
      [PEARL_WALL_Z, -1],
    ]) {
      const at = (deep: number) => z - face * (0.05 - deep);
      const whiteH = WALL_H - BLUE_TOP;
      k.box(
        "solid",
        "#EDEFEF",
        [WALL_W, whiteH, 0.1],
        [0, BLUE_TOP + whiteH / 2, at(0)]
      );
      k.box(
        "solid",
        "#1F55B8",
        [WALL_W, BLUE_TOP, 0.1],
        [0, BLUE_TOP / 2, at(0.006)]
      );
      k.box("solid", "#C9CFD4", [WALL_W, 0.02, 0.1], [0, BLUE_TOP, at(0.012)]);
      for (let x = -WALL_W / 2 + PANEL_W / 2; x < WALL_W / 2; x += PANEL_W)
        k.box(
          "solid",
          "#143C86",
          [0.008, BLUE_TOP, 0.1],
          [x, BLUE_TOP / 2 - 0.01, at(0.008)]
        );
    }
    k.box("solid", "#DADCDA", [WALL_W, 0.02, 6], [0, -0.01, 1.6]);
    for (let x = -WALL_W / 2; x < WALL_W / 2; x += TILE)
      k.box("solid", "#A9ADAB", [0.008, 0.002, 6], [x, 0, 1.6]);
    for (let z = -1.4; z < 4.6; z += TILE)
      k.box("solid", "#A9ADAB", [WALL_W, 0.002, 0.008], [0, 0, z]);
    return k;
  });

export function Room3D() {
  const { scene, gl } = useThree();
  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    scene.environment = roomTexture();
    scene.environmentIntensity = 1;
  }, [scene, gl]);

  return (
    <group>
      <hemisphereLight args={["#ffffff", "#d8d2cc", 1]} />
      <directionalLight position={[3.4, 4.6, 2.4]} intensity={1.5} />
      <Model3D of={roomModel()} />
    </group>
  );
}
