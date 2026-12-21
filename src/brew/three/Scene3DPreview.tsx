// Bản thử 3D (G15a, mở bằng ?brewdev=3d): quầy low-poly, khách là ảnh dựng đứng, ly trong suốt có nước.
// Mục đích: đo khung hình/giây trên web và điện thoại cũ trước khi vẽ lại cả màn chơi bằng 3D.
import { Canvas, useFrame, useLoader } from "@react-three/fiber/native";
import { Asset } from "expo-asset";
import { cacheDirectory, copyAsync } from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { Suspense, useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import * as THREE from "three";
import { Text } from "../../ui/Text";
import { CHARACTER_IMAGES } from "../characters/images";

const CUSTOMERS = ["cho_corgi", "cho_husky", "cho_den_gau"];

// expo-gl trên điện thoại giải mã ảnh bằng stb_image (không đọc được WebP) → đổi sang PNG một lần; web đọc thẳng.
async function textureUrl(src: number): Promise<string> {
  if (Platform.OS === "web") return src as unknown as string;
  const asset = await Asset.fromModule(src).downloadAsync();
  let uri = asset.localUri ?? asset.uri;
  // APK release: ảnh là tài nguyên Android (tên trần, không có "file://") → chép ra cache như r3f làm
  if (!uri.includes(":")) {
    const to = `${cacheDirectory}ExponentAsset-${asset.hash}.${asset.type}`;
    await copyAsync({ from: uri, to });
    uri = to;
  }
  const png = await ImageManipulator.manipulateAsync(uri, [], {
    format: ImageManipulator.SaveFormat.PNG,
  });
  return png.uri;
}

function Customer({ id, x }: { id: string; x: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    textureUrl(CHARACTER_IMAGES[id].src as number).then(setUrl, (e) =>
      console.warn("Ảnh khách 3D:", e)
    );
  }, [id]);
  return url ? <CustomerMesh url={url} x={x} /> : null;
}

function CustomerMesh({ url, x }: { url: string; x: number }) {
  const tex = useLoader(THREE.TextureLoader, url);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current)
      ref.current.position.y =
        1.55 + Math.sin(clock.elapsedTime * 2 + x) * 0.04;
  });
  return (
    <mesh ref={ref} position={[x, 1.55, -1.6]}>
      <planeGeometry args={[1.1, 1.1]} />
      <meshBasicMaterial map={tex} transparent alphaTest={0.05} />
    </mesh>
  );
}

function Cup({ x, fill, color }: { x: number; fill: number; color: string }) {
  return (
    <group position={[x, 1.02, 0.35]}>
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.2, 0.15, 0.52, 20, 1, true]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.35}
          roughness={0.1}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, (0.5 * fill) / 2, 0]}>
        <cylinderGeometry args={[0.15 + 0.045 * fill, 0.148, 0.5 * fill, 20]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Fps({ onFps }: { onFps: (n: number) => void }) {
  const acc = useRef({ n: 0, t: 0 });
  useFrame((_, dt) => {
    acc.current.n++;
    acc.current.t += dt;
    if (acc.current.t >= 1) {
      onFps(Math.round(acc.current.n / acc.current.t));
      acc.current = { n: 0, t: 0 };
    }
  });
  return null;
}

export function Scene3DPreview() {
  const [fps, setFps] = useState(0);
  return (
    <View style={{ flex: 1, minHeight: 640 }}>
      <Canvas
        camera={{ position: [0, 3.1, 3.6], fov: 50 }}
        onCreated={({ camera }) => camera.lookAt(0, 1.2, -0.6)}
      >
        <color attach="background" args={["#ffe9ef"]} />
        <hemisphereLight args={["#fff6f0", "#b9a3c9", 1.1]} />
        <directionalLight position={[2, 5, 3]} intensity={1.6} />
        {/* Tường + cửa sổ gọi món */}
        <mesh position={[0, 2, -2.2]}>
          <boxGeometry args={[6, 4, 0.1]} />
          <meshStandardMaterial color="#f6d9e2" />
        </mesh>
        <mesh position={[0, 1.6, -2.1]}>
          <boxGeometry args={[4.2, 1.5, 0.05]} />
          <meshStandardMaterial color="#cfe8f6" />
        </mesh>
        <Suspense fallback={null}>
          {CUSTOMERS.map((id, i) => (
            <Customer key={id} id={id} x={(i - 1) * 1.35} />
          ))}
        </Suspense>
        {/* Quầy: thân + mặt đá sáng hơn */}
        <mesh position={[0, 0.5, 0.2]}>
          <boxGeometry args={[5, 1, 1.4]} />
          <meshStandardMaterial color="#c9748e" />
        </mesh>
        <mesh position={[0, 1.01, 0.2]}>
          <boxGeometry args={[5.1, 0.06, 1.5]} />
          <meshStandardMaterial color="#fbf3f5" roughness={0.3} />
        </mesh>
        <Cup x={-1} fill={0.7} color="#a5673f" />
        <Cup x={0} fill={0.45} color="#e7c27d" />
        <Cup x={1} fill={0.9} color="#7fb069" />
        <Fps onFps={setFps} />
      </Canvas>
      <Text
        style={{ position: "absolute", top: 8, left: 8, fontWeight: "700" }}
        accessibilityLiveRegion="polite"
      >
        {fps} khung/giây
      </Text>
    </View>
  );
}
