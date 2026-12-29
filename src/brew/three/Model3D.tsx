import * as THREE from "three";
import type { Look, Model } from "./kit";
import { CLEAR_LOOK, STEEL_LOOK } from "./look";

const LOOKS: Record<Look, THREE.MeshStandardMaterialParameters> = {
  steel: STEEL_LOOK,
  solid: { metalness: 0, roughness: 0.32 },
  frost: { ...CLEAR_LOOK, color: "#FFFFFF", roughness: 0.3 },
  glass: { ...CLEAR_LOOK, color: "#FFFFFF", roughness: 0.05, opacity: 0.22 },
};

const made = new Map<string, THREE.MeshStandardMaterial>();
function material(look: Look, glow: boolean) {
  const key = `${look}-${glow}`;
  let m = made.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      ...LOOKS[look],
      ...(glow && { emissive: "#F5B82E", emissiveIntensity: 0.7 }),
    });
    m.forceSinglePass = true;
    made.set(key, m);
  }
  return m;
}

export function Model3D({ of, glow = false }: { of: Model; glow?: boolean }) {
  return of.map(({ look, geometry }) => (
    <mesh key={look} geometry={geometry} material={material(look, glow)} />
  ));
}
