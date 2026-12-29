import { Model3D } from "./Model3D";
import { beakerModel } from "./props";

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
      <Model3D of={beakerModel(r, h)} />
    </group>
  );
}
