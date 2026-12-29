import { useMemo } from "react";
import { COUNTER_Y } from "./bench";
import { lidData, useLidSwing } from "./lid";
import { pearlShadows, WET_LOOK } from "./look";
import { Model3D } from "./Model3D";
import { pearlLayout, type PearlSlot } from "./pearl";
import {
  pearlBodyModel,
  pearlJugModel,
  pearlLidModel,
  pearlTableModel,
} from "./pearlProps";
import type { PickTarget } from "./pick";
import { toppingGeometry } from "./pieces";
import { ladleModel } from "./props";
import { PEARL_Z } from "./rig";
import { Shadows } from "./Room3D";

type SlotProps = {
  slot: PearlSlot;
  open: boolean;
  closable: boolean;
  reduceMotion: boolean;
};

function PearlSlotMesh({ slot, open, closable, reduceMotion }: SlotProps) {
  const lidRef = useLidSwing(open, reduceMotion);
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

  return (
    <group position={[slot.x, COUNTER_Y, slot.z]}>
      <group userData={{ pick }}>
        <Model3D of={pearlBodyModel(slot)} />
        {open ? (
          <mesh
            geometry={
              pot
                ? toppingGeometry(item, 0.34, 0.34, true)
                : toppingGeometry(item, 0.28, 0.22)
            }
            position={[0, lidY - (pot ? 0.004 : 0.002), 0]}
          >
            <meshStandardMaterial vertexColors {...WET_LOOK} />
          </mesh>
        ) : null}
        {open && !pot ? <Model3D of={ladleModel()} /> : null}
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
          <Model3D of={pearlLidModel(slot)} />
        </group>
      </group>
    </group>
  );
}

export function Pearl3D({
  isOpen,
  closable,
  reduceMotion,
}: {
  isOpen: (t: PickTarget) => boolean;
  closable: boolean;
  reduceMotion: boolean;
}) {
  const layout = useMemo(pearlLayout, []);
  const { table, slots, ladles } = layout;
  const shadows = useMemo(() => pearlShadows(layout), [layout]);
  return (
    <group position={[0, 0, PEARL_Z]} rotation={[0, Math.PI, 0]}>
      <Model3D of={pearlTableModel(table)} />
      <Shadows spots={shadows} />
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
          <Model3D of={pearlJugModel(l.item)} />
        </group>
      ))}
    </group>
  );
}
