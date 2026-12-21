// Một khách 3D low-poly đứng sau quầy gọi món: gốc (0,0,0) là mép trên quầy, mặt nhìn về +z.
// Nét mặt theo tâm trạng (looks.faceFor); chuyển động: trồi lên khi tới, nhún khi chờ nhận đơn, rung khi giận,
// nghiêng đầu khi sốt ruột, nước mắt rơi khi khóc, nhảy rồi lặn khi nhận ly, quay lưng lặn khi bỏ đi.
import { useFrame } from "@react-three/fiber/native";
import { memo, useRef } from "react";
import * as THREE from "three";
import type { Mood } from "../../engine/types";
import { faceFor, type Face, type Look } from "./looks";

const INK = "#2B2340";
const PINK = "#F4B6C2";
const TEAR = "#6EC6FF";
const SCALE = 1;
const HEAD_Y = 0.4;
const R = 0.26; // bán kính đầu

const mats = new Map<string, THREE.MeshLambertMaterial>();
/** Vật liệu dùng chung theo màu (nhiều khách cùng màu không tạo thêm). */
function mat(color: string, opacity = 1) {
  const key = `${color}/${opacity}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
      transparent: opacity < 1,
      opacity,
    });
    mats.set(key, m);
  }
  return m;
}

const G = {
  head: new THREE.IcosahedronGeometry(R, 1),
  ball: new THREE.SphereGeometry(1, 8, 6),
  smooth: new THREE.SphereGeometry(1, 10, 8),
  body: new THREE.CylinderGeometry(0.17, 0.23, 0.5, 7),
  sleeve: new THREE.CylinderGeometry(0.055, 0.065, 0.22, 6),
  earCat: new THREE.ConeGeometry(0.1, 0.17, 4),
  earCatIn: new THREE.ConeGeometry(0.055, 0.1, 4),
  earUp: new THREE.ConeGeometry(0.1, 0.2, 4),
  arcUp: new THREE.TorusGeometry(0.035, 0.011, 4, 8, Math.PI), // ∩
  arcSmall: new THREE.TorusGeometry(0.024, 0.009, 4, 8, Math.PI),
  grin: new THREE.CircleGeometry(0.05, 10, Math.PI, Math.PI), // nửa đĩa dưới
  box: new THREE.BoxGeometry(1, 1, 1),
  patch: new THREE.SphereGeometry(R * 1.03, 9, 4, 0, Math.PI * 2, 0, 0.75), // chỏm lông lệch một bên đầu
  capDome: new THREE.SphereGeometry(0.2, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2),
  disc: new THREE.CylinderGeometry(1, 1, 1, 12),
  ring: new THREE.TorusGeometry(0.05, 0.011, 4, 12),
  cone: new THREE.ConeGeometry(1, 1, 8),
  banana: new THREE.TorusGeometry(0.09, 0.026, 5, 8, 2.2),
};

type V3 = [number, number, number];
function Part({
  g,
  color,
  p = [0, 0, 0],
  s = [1, 1, 1],
  r = [0, 0, 0],
  opacity,
}: {
  g: THREE.BufferGeometry;
  color: string;
  p?: V3;
  s?: V3 | number;
  r?: V3;
  opacity?: number;
}) {
  return (
    <mesh
      geometry={g}
      material={mat(color, opacity)}
      position={p}
      scale={s}
      rotation={r}
    />
  );
}

function Eyes({ face }: { face: Face }) {
  return (
    <>
      {[-1, 1].map((side) => {
        const x = side * 0.095;
        if (face.eyes === "happy")
          return (
            <Part key={side} g={G.arcUp} color={INK} p={[x, 0.02, 0.245]} />
          );
        if (face.eyes === "squeeze")
          // > < : hai nét gạch chụm về phía mũi
          return (
            <group key={side} position={[x, 0.03, 0.245]}>
              {[1, -1].map((up) => (
                <Part
                  key={up}
                  g={G.box}
                  color={INK}
                  p={[0, up * 0.013, 0]}
                  s={[0.055, 0.014, 0.014]}
                  r={[0, 0, up * side * 0.5]}
                />
              ))}
            </group>
          );
        if (face.eyes === "wide")
          return (
            <group key={side} position={[x, 0.035, 0.235]}>
              <Part g={G.smooth} color="#FFFFFF" s={[0.062, 0.068, 0.03]} />
              <Part
                g={G.smooth}
                color={INK}
                p={[0, 0, 0.022]}
                s={[0.032, 0.036, 0.015]}
              />
            </group>
          );
        return (
          <group key={side} position={[x, 0.03, 0.235]}>
            <Part g={G.smooth} color={INK} s={[0.038, 0.05, 0.022]} />
            <Part
              g={G.smooth}
              color="#FFFFFF"
              p={[0.012, 0.018, 0.018]}
              s={0.013}
            />
          </group>
        );
      })}
      {face.brow !== 0 &&
        [-1, 1].map((side) => (
          <Part
            key={`b${side}`}
            g={G.box}
            color={INK}
            p={[side * 0.1, 0.115, 0.228]}
            s={[0.085, 0.02, 0.02]}
            r={[0, 0, side * face.brow]}
          />
        ))}
    </>
  );
}

function Mouth({ face, look, z }: { face: Face; look: Look; z: number }) {
  const y = -0.105;
  switch (face.mouth) {
    case "grin":
      return (
        <>
          <Part g={G.grin} color="#7A2E3A" p={[0, y + 0.02, z]} />
          <Part
            g={G.smooth}
            color="#F27C8E"
            p={[0, y - 0.012, z + 0.001]}
            s={[0.025, 0.014, 0.005]}
          />
        </>
      );
    case "frown":
      return <Part g={G.arcUp} color={INK} p={[0, y - 0.02, z]} />;
    case "open":
      return (
        <Part
          g={G.smooth}
          color="#7A2E3A"
          p={[0, y - 0.005, z]}
          s={[0.032, 0.04, 0.012]}
        />
      );
    case "flat":
      return (
        <Part g={G.box} color={INK} p={[0, y, z]} s={[0.06, 0.013, 0.01]} />
      );
    default: // smile: mèo miệng chữ w, chó một vòng cười
      return look.species === "cat" ? (
        <>
          {[-1, 1].map((side) => (
            <Part
              key={side}
              g={G.arcSmall}
              color={INK}
              p={[side * 0.024, y + 0.01, z]}
              r={[0, 0, Math.PI]}
            />
          ))}
        </>
      ) : (
        <Part
          g={G.arcUp}
          color={INK}
          p={[0, y + 0.015, z]}
          r={[0, 0, Math.PI]}
        />
      );
  }
}

function Ears({ look }: { look: Look }) {
  const c = look.earColor ?? look.fur;
  return (
    <>
      {[-1, 1].map((side) => {
        if (look.ears === "flop")
          return (
            <Part
              key={side}
              g={G.ball}
              color={c}
              p={[side * 0.245, 0.04, -0.01]}
              s={[0.065, 0.15, 0.05]}
              r={[0, 0, side * 0.35]}
            />
          );
        const up = look.ears === "up";
        return (
          <group
            key={side}
            position={[side * (up ? 0.17 : 0.165), 0.21, -0.02]}
            rotation={[0, 0, -side * (up ? 0.28 : 0.38)]}
          >
            <Part g={up ? G.earUp : G.earCat} color={c} />
            <Part
              g={G.earCatIn}
              color={up ? look.light : PINK}
              p={[0, -0.02, 0.04]}
            />
          </group>
        );
      })}
    </>
  );
}

function Hat({ look, capColor }: { look: Look; capColor: string }) {
  if (look.hat === "cap")
    return (
      <group position={[0, 0.13, 0]}>
        <Part g={G.capDome} color={capColor} s={[1, 0.85, 1]} />
        <Part
          g={G.disc}
          color={capColor}
          p={[0, 0.005, 0.15]}
          s={[0.15, 0.02, 0.13]}
        />
        <Part g={G.smooth} color="#FFFFFF" p={[0, 0.17, 0]} s={0.025} />
      </group>
    );
  if (look.hat === "beanie")
    return (
      <group position={[0, 0.1, 0]}>
        <Part g={G.capDome} color="#D9A23A" s={[1.18, 1.05, 1.18]} />
        <Part
          g={G.disc}
          color="#B5832A"
          p={[0, 0.01, 0]}
          s={[0.245, 0.06, 0.245]}
        />
        <Part g={G.ball} color="#E8B95A" p={[0, 0.23, 0]} s={0.05} />
      </group>
    );
  if (look.hat === "quaithao")
    return (
      <group position={[0, 0.2, 0]} rotation={[0.12, 0, 0]}>
        <Part g={G.disc} color="#E6D3A0" s={[0.46, 0.02, 0.46]} />
        <Part
          g={G.disc}
          color="#D8C08A"
          p={[0, 0.03, 0]}
          s={[0.17, 0.05, 0.17]}
        />
        <Part
          g={G.disc}
          color="#C0392B"
          p={[0, -0.015, 0]}
          s={[0.3, 0.012, 0.3]}
        />
      </group>
    );
  return null;
}

function Glasses({ look }: { look: Look }) {
  if (look.sunglasses)
    return (
      <group position={[0, 0.035, 0.258]}>
        {[-1, 1].map((side) => (
          <Part
            key={side}
            g={G.disc}
            color="#1E1B2E"
            p={[side * 0.095, 0, 0]}
            s={[0.062, 0.015, 0.05]}
            r={[Math.PI / 2, 0, 0]}
          />
        ))}
        <Part
          g={G.box}
          color="#1E1B2E"
          s={[0.07, 0.014, 0.012]}
          p={[0, 0.01, 0]}
        />
      </group>
    );
  if (!look.glasses) return null;
  return (
    <group position={[0, 0.035, 0.262]}>
      {[-1, 1].map((side) => (
        <Part
          key={side}
          g={G.ring}
          color={look.glasses!}
          p={[side * 0.095, 0, 0]}
        />
      ))}
      <Part g={G.box} color={look.glasses} s={[0.05, 0.012, 0.012]} />
    </group>
  );
}

function PropItem({ look }: { look: Look }) {
  switch (look.prop) {
    case "purse":
      return (
        <group position={[0, 0.07, 0.26]}>
          <Part g={G.box} color="#C2185B" s={[0.16, 0.11, 0.06]} />
          <Part g={G.arcSmall} color="#8E1446" p={[0, 0.055, 0]} s={1.6} />
        </group>
      );
    case "money":
      return (
        <group position={[0, 0.06, 0.27]} rotation={[-0.4, 0, 0.12]}>
          <Part g={G.box} color="#66BB6A" s={[0.18, 0.095, 0.015]} />
          <Part
            g={G.disc}
            color="#2E7D32"
            p={[0, 0, 0.01]}
            s={[0.025, 0.005, 0.025]}
            r={[Math.PI / 2, 0, 0]}
          />
        </group>
      );
    case "phone":
      return (
        <group position={[0.02, 0.09, 0.27]} rotation={[-0.25, 0, -0.15]}>
          <Part g={G.box} color={INK} s={[0.085, 0.15, 0.016]} />
          <Part
            g={G.box}
            color="#7FD1FF"
            p={[0, 0.005, 0.009]}
            s={[0.07, 0.12, 0.002]}
          />
        </group>
      );
    case "banana":
      return (
        <Part
          g={G.banana}
          color="#F7D046"
          p={[0.02, 0.04, 0.27]}
          r={[0.3, 0, 0.5]}
        />
      );
    case "card":
      return (
        <group position={[0.02, 0.1, 0.27]} rotation={[-0.2, 0, -0.1]}>
          <Part g={G.box} color="#FFFFFF" s={[0.12, 0.16, 0.01]} />
          <Part
            g={G.box}
            color="#3F51B5"
            p={[0, 0.045, 0.006]}
            s={[0.1, 0.03, 0.002]}
          />
        </group>
      );
    case "fish":
      return (
        <group position={[0, 0.07, 0.27]}>
          <Part g={G.ball} color="#64B5F6" s={[0.15, 0.065, 0.045]} />
          <Part
            g={G.cone}
            color="#42A5F5"
            p={[-0.17, 0, 0]}
            s={[0.05, 0.07, 0.03]}
            r={[0, 0, Math.PI / 2]}
          />
          <Part g={G.smooth} color={INK} p={[0.1, 0.015, 0.04]} s={0.012} />
        </group>
      );
    case "mic":
      return (
        <group position={[0.13, 0.17, 0.27]} rotation={[0.3, 0, 0.35]}>
          <Part g={G.disc} color={INK} s={[0.018, 0.16, 0.018]} />
          <Part g={G.ball} color="#B0B0B0" p={[0, 0.1, 0]} s={0.042} />
        </group>
      );
  }
}

function Heart({ x }: { x: number }) {
  return (
    <group position={[x, 0.5, 0]} rotation={[0, 0, x > 0 ? -0.25 : 0.25]}>
      <Part g={G.ball} color="#FF4F8B" p={[-0.035, 0, 0]} s={0.05} />
      <Part g={G.ball} color="#FF4F8B" p={[0.035, 0, 0]} s={0.05} />
      <Part
        g={G.cone}
        color="#FF4F8B"
        p={[0, -0.055, 0]}
        s={[0.075, 0.085, 0.04]}
        r={[0, 0, Math.PI]}
      />
    </group>
  );
}

const easeOutBack = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

function Customer3DImpl({
  look,
  mood,
  x,
  alert,
  done,
  capColor,
  reduceMotion,
  seed,
}: {
  look: Look;
  mood: Mood;
  x: number;
  alert: boolean;
  done?: "served" | "left";
  capColor: string;
  reduceMotion: boolean;
  seed: number;
}) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tears = useRef<THREE.Group>(null);
  const hearts = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  const doneAt = useRef<number | null>(null);
  const face = faceFor(mood);
  const wide = look.wide ?? 1;
  const dog = look.species === "dog";
  const mouthZ = dog ? 0.335 : 0.282;

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const g = root.current;
    const h = head.current;
    if (!g || !h) return;
    if (born.current === null) born.current = t;
    if (done && doneAt.current === null) doneAt.current = t;
    if (reduceMotion) {
      g.position.set(x, done ? -0.12 : 0, 0);
      g.rotation.y = 0;
      h.rotation.z = face.tilt;
      return;
    }
    let y = -0.8 * (1 - easeOutBack(Math.min(1, (t - born.current) / 0.5)));
    let rotY = 0;
    if (done && doneAt.current !== null) {
      const d = Math.min(1, (t - doneAt.current) / 1.2);
      if (done === "served")
        y += 0.14 * Math.sin(Math.PI * Math.min(1, d * 2.2));
      else rotY = Math.PI * Math.min(1, d * 1.6);
      y -= 0.9 * Math.max(0, (d - 0.45) / 0.55) ** 2;
    }
    if (alert) y += 0.035 * Math.abs(Math.sin(t * 6));
    // Khách trước rời đi thì khách sau trượt sang ô mới (không nhảy cóc).
    g.position.x =
      born.current === t ? x : THREE.MathUtils.damp(g.position.x, x, 8, dt);
    g.position.y = y;
    g.rotation.y = rotY;
    g.scale.y = 1 + 0.015 * Math.sin(t * 2 + seed);
    if (mood === "angry") g.position.x += 0.022 * Math.sin(t * 45);
    h.rotation.z =
      face.tilt +
      (mood === "impatient"
        ? 0.15 * Math.sin(t * 3)
        : 0.03 * Math.sin(t * 1.3 + seed));
    h.scale.setScalar(mood === "huh" ? 1.06 : 1);
    tears.current?.children.forEach((c, i) => {
      c.position.y = -0.02 - ((t * 0.7 + i * 0.5) % 1) * 0.16;
    });
    if (hearts.current) hearts.current.position.y = 0.025 * Math.sin(t * 3);
  });

  return (
    <group ref={root}>
      <group scale={SCALE}>
        {/* Thân + tay áo, chân trước đặt trên mép quầy */}
        <Part
          g={G.body}
          color={look.shirt}
          p={[0, -0.12, 0]}
          s={[wide, 1, 1]}
        />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Part
              g={G.sleeve}
              color={look.shirt}
              p={[side * 0.17 * wide, 0.05, 0.11]}
              r={[1.2, 0, side * -0.2]}
            />
            <Part
              g={G.ball}
              color={look.fur}
              p={[side * 0.15 * wide, 0.03, 0.21]}
              s={[0.075, 0.055, 0.085]}
            />
          </group>
        ))}
        {look.necktie && (
          <group position={[0, 0.07, 0.19]}>
            <Part g={G.box} color={look.necktie} s={[0.04, 0.035, 0.02]} />
            <Part
              g={G.cone}
              color={look.necktie}
              p={[0, -0.06, 0]}
              s={[0.03, 0.09, 0.012]}
              r={[0, 0, Math.PI]}
            />
          </group>
        )}
        <PropItem look={look} />

        <group ref={head} position={[0, HEAD_Y, 0]}>
          <group scale={[wide, 1, 1]}>
            <Part g={G.head} color={look.fur} s={[1.06, 0.96, 1]} />
            {look.patch?.at === "top" && (
              <Part g={G.patch} color={look.patch.color} r={[0.2, 0, 0.9]} />
            )}
            {look.patch?.at === "eye" && (
              <Part
                g={G.smooth}
                color={look.patch.color}
                p={[0.1, 0.035, 0.232]}
                s={[0.085, 0.085, 0.03]}
              />
            )}
            {/* Mõm: chó dài hơn và nhô ra; mũi */}
            <Part
              g={G.ball}
              color={look.muzzle ?? look.light}
              p={[0, -0.07, dog ? 0.21 : 0.2]}
              s={dog ? [0.14, 0.1, 0.14] : [0.145, 0.095, 0.09]}
            />
            <Part
              g={G.smooth}
              color={dog ? INK : "#E88A9A"}
              p={[0, dog ? -0.03 : -0.035, dog ? 0.345 : 0.29]}
              s={dog ? [0.045, 0.03, 0.03] : [0.028, 0.02, 0.02]}
            />
            <Ears look={look} />
            <Eyes face={face} />
            <Mouth face={face} look={look} z={mouthZ} />
            {face.blush &&
              [-1, 1].map((side) => (
                <Part
                  key={side}
                  g={G.smooth}
                  color={mood === "angry" ? "#FF6B6B" : "#F48FB1"}
                  p={[side * 0.16, -0.045, 0.2]}
                  s={[0.05, 0.03, 0.02]}
                  opacity={0.85}
                />
              ))}
            {face.tears && (
              <group ref={tears}>
                {[-1, 1, -1, 1].map((side, i) => (
                  <Part
                    key={i}
                    g={G.smooth}
                    color={TEAR}
                    p={[side * 0.12, -0.02, 0.24]}
                    s={[0.02, 0.028, 0.02]}
                  />
                ))}
              </group>
            )}
            {face.sweat && (
              <group position={[0.23, 0.17, 0.1]}>
                <Part g={G.smooth} color={TEAR} s={0.035} />
                <Part
                  g={G.cone}
                  color={TEAR}
                  p={[0, 0.04, 0]}
                  s={[0.025, 0.04, 0.025]}
                />
              </group>
            )}
            <Glasses look={look} />
            <Hat look={look} capColor={capColor} />
          </group>
        </group>
        {look.hearts && (
          <group ref={hearts}>
            <Heart x={-0.48} />
            <Heart x={0.48} />
          </group>
        )}
      </group>
    </group>
  );
}

export const Customer3D = memo(Customer3DImpl);
