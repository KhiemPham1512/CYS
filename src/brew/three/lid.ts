import { useFrame } from "@react-three/fiber/native";
import { useRef } from "react";
import * as THREE from "three";
import type { PickTarget } from "./pick";

const LID_OPEN_RAD = -1.9;
const DAMP_LAMBDA = 10;

export function useLidSwing(open: boolean, reduceMotion: boolean) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = open ? LID_OPEN_RAD : 0;
    ref.current.rotation.x = reduceMotion
      ? target
      : THREE.MathUtils.damp(ref.current.rotation.x, target, DAMP_LAMBDA, dt);
  });
  return ref;
}

export const lidData = (
  open: boolean,
  closable: boolean,
  below: PickTarget,
  lid: PickTarget
) => (open ? (closable ? { pick: lid } : {}) : { pick: below });
