import { useThree } from "@react-three/fiber/native";
import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import {
  brickTexture,
  roomTexture,
  shadowGeometry,
  shadowTexture,
  type ShadowSpot,
} from "./look";
import { PEARL_Z } from "./rig";

const BRICK_REPEAT_M = 0.44;
const WALL_W = 13;
const WALL_H = 3.4;
const BENCH_WALL_Z = -0.8;
const PEARL_WALL_Z = PEARL_Z + 1;
const FLOOR_COLOR = "#C9B49A";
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

function wallGeometry() {
  const g = new THREE.PlaneGeometry(WALL_W, WALL_H);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (uv.getX(i) * WALL_W) / BRICK_REPEAT_M,
      (uv.getY(i) * WALL_H * 2) / BRICK_REPEAT_M
    );
  return g;
}

export function Room3D() {
  const { scene, gl } = useThree();
  const wall = useMemo(wallGeometry, []);
  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    scene.environment = roomTexture();
    scene.environmentIntensity = 1;
  }, [scene, gl]);

  return (
    <group>
      <hemisphereLight args={["#ffffff", "#d8d2cc", 1]} />
      <directionalLight position={[2, 5, 3]} intensity={1.5} />
      <mesh geometry={wall} position={[0, WALL_H / 2, BENCH_WALL_Z]}>
        <meshStandardMaterial map={brickTexture()} roughness={0.35} />
      </mesh>
      <mesh
        geometry={wall}
        position={[0, WALL_H / 2, PEARL_WALL_Z]}
        rotation={[0, Math.PI, 0]}
      >
        <meshStandardMaterial map={brickTexture()} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 1.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WALL_W, 6]} />
        <meshStandardMaterial color={FLOOR_COLOR} roughness={0.6} />
      </mesh>
    </group>
  );
}
