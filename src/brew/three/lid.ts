import { useFrame } from "@react-three/fiber/native";
import { useRef } from "react";
import * as THREE from "three";
import type { PickTarget } from "./pick";

const LID_OPEN_RAD = -1.9;
const DAMP_LAMBDA = 10;

export function useLidSwing(
  open: boolean,
  reduceMotion: boolean,
  axis: "x" | "y" | "z" = "x",
  openRad = LID_OPEN_RAD
) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = open ? openRad : 0;
    const now = ref.current.rotation;
    now[axis] = reduceMotion
      ? target
      : THREE.MathUtils.damp(now[axis], target, DAMP_LAMBDA, dt);
  });
  return ref;
}

export const lidData = (
  open: boolean,
  closable: boolean,
  below: PickTarget,
  lid: PickTarget
) => (open ? (closable ? { pick: lid } : {}) : { pick: below });
