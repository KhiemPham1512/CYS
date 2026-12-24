import * as THREE from "three";

const MARK = "#5E5674";

export function MeasureCup3D({
  r,
  h,
  fill = 0,
  color,
}: {
  r: number;
  h: number;
  fill?: number;
  color?: string;
}) {
  const liquidH = h * 0.95 * fill;
  return (
    <group>
      {color && liquidH > 0.002 ? (
        <mesh position={[0, liquidH / 2 + 0.004, 0]}>
          <cylinderGeometry args={[r * 0.9, r * 0.8, liquidH, 16]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
      ) : null}
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[r, r * 0.84, h, 16, 1, true]} />
        <meshStandardMaterial
          color="#FFFFFF"
          transparent
          opacity={0.5}
          roughness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
          forceSinglePass
        />
      </mesh>
      <mesh position={[0, h * 0.5, 0]}>
        <cylinderGeometry args={[r * 0.94, r * 0.94, 0.006, 16, 1, true]} />
        <meshStandardMaterial color={MARK} />
      </mesh>
    </group>
  );
}
