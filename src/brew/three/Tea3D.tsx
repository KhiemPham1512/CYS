// Khu Tủ trà + máy ép 3D (x = 3.6): tủ mát nằm 2 cánh kính kéo, 9 thùng inox có ca đong; quầy nhỏ bên phải
// có ly, ca trà, máy ép, bình nước lọc. Không nhãn chữ (user chốt 22/12/2026): nhận trà bằng màu + vị trí,
// chạm thùng thì tên hiện ~1 giây.
import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { PerformedStep } from "../engine/types";
import { Lift } from "./Cold3D";
import { glassTapDoor, type PickTarget, type TeaDoor } from "./pick";
import { pitcherFill, teaLayout, type TeaBucket, type TeaLayout } from "./tea";

export type Tea3DProps = {
  isOpen: (t: PickTarget) => boolean;
  lifted?: IngredientId;
  pitcher: readonly PerformedStep[]; // ca trà của ly đang chọn
  reduceMotion: boolean;
};

const DAMP_LAMBDA = 10;
const SHELL = "#C9CED3";
const SHELL_INNER = "#E3E7EA";
const RIM = "#4F555B";
const STEEL = "#B8BEC4";
const COUNTER_BODY = "#D8C8B8";
const COUNTER_TOP = "#F4EFE8";
const MARK = "#5E5674";
const SEALER_RED = "#D9544A";

const PITCHER_TARGET: PickTarget = { kind: "pitcher" };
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
    // Vỏ tủ đặc: chạm vào viền không trúng nhầm thùng bên trong.
    <group position={[c.x, 0, c.z]} userData={{ block: true }}>
      <mesh position={[0, c.floorY / 2, 0]}>
        <boxGeometry args={[c.width, c.floorY, c.depth]} />
        <meshStandardMaterial color={SHELL} roughness={0.45} metalness={0.3} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={`x${k}`} position={[k * sideX, wallY, 0]}>
          <boxGeometry args={[c.wall, wallH, c.depth]} />
          <meshStandardMaterial color={SHELL_INNER} roughness={0.5} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh key={`z${k}`} position={[0, wallY, k * endZ]}>
          <boxGeometry args={[c.width - c.wall * 2, wallH, c.wall]} />
          <meshStandardMaterial color={SHELL_INNER} roughness={0.5} />
        </mesh>
      ))}
      {/* Viền đen mép trên + đèn tuýp trong vách sau (như tủ thật) */}
      {[-1, 1].map((k) => (
        <mesh key={`rz${k}`} position={[0, c.height + 0.01, k * endZ]}>
          <boxGeometry args={[c.width, 0.02, c.wall + 0.02]} />
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh key={`rx${k}`} position={[k * sideX, c.height + 0.01, 0]}>
          <boxGeometry args={[c.wall + 0.02, 0.02, c.depth]} />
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

/** Một cánh kính kéo: mở = trượt sang nửa kia (cánh trái ray dưới, cánh phải ray trên). */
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
  tapDoor: TeaDoor; // cánh mà chạm vào tấm kính này nhắm tới (glassTapDoor)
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
    // Đóng: chạm cả tấm kính để mở (hoặc khép cánh đang mở chồng lên nó). Mở: tia đi xuyên, chỉ tay nắm còn nhận chạm.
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
      {/* Khung viền đen: thấy rõ cánh đang ở đâu dù kính trong */}
      {[-1, 1].map((k) => (
        <mesh key={`fz${k}`} position={[0, 0.004, (k * (depth - 0.03)) / 2]}>
          <boxGeometry args={[half + 0.04, 0.02, 0.03]} />
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <mesh key={`fx${k}`} position={[(k * (half + 0.01)) / 2, 0.004, 0]}>
          <boxGeometry args={[0.03, 0.02, depth]} />
          <meshStandardMaterial color={RIM} roughness={0.4} />
        </mesh>
      ))}
      {/* Tay nắm mép ngoài: khi cánh đã mở, chạm tay nắm để đóng */}
      <mesh
        position={[(left ? -1 : 1) * (half / 2 - 0.06), 0.022, 0]}
        userData={{ pick: target }}
      >
        <boxGeometry args={[0.05, 0.03, depth * 0.45]} />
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
            roughness={0.35}
            metalness={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Mặt nước trà */}
        <mesh position={[0, h * 0.82, 0]}>
          <cylinderGeometry args={[r * 0.97, r * 0.97, 0.01, 20]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR[b.item]}
            roughness={0.3}
          />
        </mesh>
        {/* Ca đong nhựa ngâm trong thùng, quai chìa ra trước */}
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
      {/* Vùng chạm vô hình cả ô, cao tới miệng thùng (dưới cánh kính) */}
      <mesh position={[0, h / 2, 0]} visible={false}>
        <boxGeometry args={[b.hit.w, h, b.hit.d]} />
      </mesh>
    </group>
  );
}

function Water({
  w,
  lifted,
  reduceMotion,
}: {
  w: TeaLayout["water"];
  lifted: boolean;
  reduceMotion: boolean;
}) {
  const pick = useMemo<PickTarget>(
    () => ({ kind: "item", item: w.item }),
    [w.item]
  );
  return (
    <group position={[w.x, w.y, w.z]} userData={{ pick }}>
      <Lift lifted={lifted} reduceMotion={reduceMotion}>
        <mesh position={[0, w.h * 0.42, 0]}>
          <cylinderGeometry args={[w.r * 0.92, w.r * 0.92, w.h * 0.8, 16]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR.nuoc_loc}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, w.h / 2, 0]}>
          <cylinderGeometry args={[w.r, w.r, w.h, 16, 1, true]} />
          <meshStandardMaterial
            color="#FFFFFF"
            transparent
            opacity={0.35}
            roughness={0.1}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, w.h + 0.02, 0]}>
          <cylinderGeometry args={[w.r * 0.5, w.r * 0.5, 0.04, 12]} />
          <meshStandardMaterial color="#3D7FC4" roughness={0.4} />
        </mesh>
      </Lift>
      <mesh position={[0, 0.16, 0]} visible={false}>
        <boxGeometry args={[0.2, 0.32, 0.2]} />
      </mesh>
    </group>
  );
}

function Pitcher({
  p,
  steps,
}: {
  p: TeaLayout["pitcher"];
  steps: readonly PerformedStep[];
}) {
  const { fill, item } = pitcherFill(steps);
  const liquidH = p.h * 0.95 * fill;
  return (
    <group position={[p.x, p.y, p.z]} userData={{ pick: PITCHER_TARGET }}>
      {item && liquidH > 0.002 ? (
        <mesh position={[0, liquidH / 2 + 0.004, 0]}>
          <cylinderGeometry args={[p.r * 0.9, p.r * 0.86, liquidH, 16]} />
          <meshStandardMaterial
            color={INGREDIENT_COLOR[item]}
            roughness={0.4}
          />
        </mesh>
      ) : null}
      <mesh position={[0, p.h / 2, 0]}>
        <cylinderGeometry args={[p.r, p.r * 0.92, p.h, 16, 1, true]} />
        <meshStandardMaterial
          color="#FFFFFF"
          transparent
          opacity={0.4}
          roughness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Vạch 500 ml */}
      <mesh position={[0, p.h * 0.5, 0]}>
        <cylinderGeometry args={[p.r * 0.97, p.r * 0.97, 0.005, 16, 1, true]} />
        <meshStandardMaterial color={MARK} />
      </mesh>
      <mesh position={[p.r + 0.022, p.h * 0.55, 0]}>
        <boxGeometry args={[0.02, p.h * 0.6, 0.025]} />
        <meshStandardMaterial color="#F2F2F2" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.16, 0]} visible={false}>
        <boxGeometry args={[0.22, 0.32, 0.26]} />
      </mesh>
    </group>
  );
}

function Sealer({ m }: { m: TeaLayout["sealer"] }) {
  const colH = m.h - 0.06 - 0.12;
  return (
    <group position={[m.x, m.y, m.z]} userData={{ pick: SEALER_TARGET }}>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[m.w, 0.06, m.d]} />
        <meshStandardMaterial color="#EDE7DE" roughness={0.5} />
      </mesh>
      {/* Khuôn đặt ly */}
      <mesh position={[0, 0.07, m.d * 0.12]}>
        <cylinderGeometry args={[0.1, 0.1, 0.02, 16]} />
        <meshStandardMaterial color="#6D7278" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.06 + colH / 2, -m.d / 2 + 0.05]}>
        <boxGeometry args={[m.w * 0.8, colH, 0.1]} />
        <meshStandardMaterial color={SEALER_RED} roughness={0.5} />
      </mesh>
      <mesh position={[0, m.h - 0.06, -m.d * 0.05]}>
        <boxGeometry args={[m.w, 0.12, m.d * 0.8]} />
        <meshStandardMaterial color={SEALER_RED} roughness={0.5} />
      </mesh>
      {/* Cần ép */}
      <mesh position={[m.w / 2 + 0.02, m.h - 0.05, 0.06]}>
        <boxGeometry args={[0.03, 0.03, 0.24]} />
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
  return (
    <group>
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
      {/* Quầy nhỏ bên phải: ly, ca trà, máy ép, nước lọc */}
      <group position={[counter.x, 0, counter.z]} userData={{ block: true }}>
        <mesh position={[0, 0.44, 0]}>
          <boxGeometry args={[counter.width, 0.88, counter.depth]} />
          <meshStandardMaterial color={COUNTER_BODY} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.89, 0]}>
          <boxGeometry args={[counter.width, 0.02, counter.depth]} />
          <meshStandardMaterial color={COUNTER_TOP} roughness={0.35} />
        </mesh>
      </group>
      <Pitcher p={layout.pitcher} steps={pitcher} />
      <Sealer m={layout.sealer} />
      <Water
        w={layout.water}
        lifted={lifted === layout.water.item}
        reduceMotion={reduceMotion}
      />
    </group>
  );
}
