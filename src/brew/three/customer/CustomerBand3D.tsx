// Dải khách 3D ghim trên màn chơi: tường gạch men + quầy gọi món inox, khách low-poly đứng sau quầy.
// Không nhận chạm (nút chạm từng khách là lớp 2D của CustomerRow). Camera trực giao: 1 ô = slotW px.
import { Canvas, useThree } from "@react-three/fiber/native";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { Customer } from "../../engine/types";
import { Customer3D } from "./Customer3D";
import { lookFor, slotX } from "./looks";

const WALL = "#DCEBF7";
const STEEL = "#C7CFD7";
const STEEL_L = "#EEF2F5";
const CAM_TILT = 0.18; // nhìn chếch xuống một chút để thấy mặt quầy
const LEDGE_AT = 0.14; // mép trên quầy ở 14% chiều cao dải tính từ dưới

// Dải khách chạy chung luồng JS với cảnh chính: vẽ 30 lần/giây là đủ cho nhún/rung (vivo Android 9 tụt
// còn 41–51 khung/giây ở Khó khi vẽ 60). Giảm chuyển động thì chỉ vẽ khi có thay đổi.
const BAND_FRAME_MS = 33;

function Ticker() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = setInterval(() => invalidate(), BAND_FRAME_MS);
    return () => clearInterval(id);
  }, [invalidate]);
  return null;
}

function BandCamera({ slotW, height }: { slotW: number; height: number }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const viewH = height / slotW; // chiều cao dải theo đơn vị cảnh
    const cy = viewH * (0.5 - LEDGE_AT);
    camera.zoom = slotW;
    camera.position.set(0, cy + 6 * Math.tan(CAM_TILT), 6);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, slotW, height]);
  return null;
}

export function CustomerBand3D({
  customers,
  slots,
  slotW,
  width,
  height,
  alerts,
  capColor,
  reduceMotion,
}: {
  customers: Customer[]; // đã cắt theo số ô
  slots: number;
  slotW: number;
  width: number;
  height: number;
  alerts: string[];
  capColor: string;
  reduceMotion: boolean;
}) {
  const span = width / slotW + 2;
  return (
    <View
      style={[StyleSheet.absoluteFill, { width, height }]}
      pointerEvents="none"
    >
      <Canvas
        orthographic
        frameloop="demand"
        camera={{ position: [0, 1, 6], zoom: slotW, near: 0.1, far: 30 }}
      >
        <BandCamera slotW={slotW} height={height} />
        {!reduceMotion && <Ticker />}
        <color attach="background" args={[WALL]} />
        <hemisphereLight args={["#fff6f0", "#b9a3c9", 1.2]} />
        <directionalLight position={[-2, 4, 5]} intensity={1.5} />
        {/* Quầy gọi món: mặt trên sáng, mặt trước inox */}
        <mesh position={[0, -0.02, 0.33]}>
          <boxGeometry args={[span, 0.04, 0.44]} />
          <meshLambertMaterial color={STEEL_L} />
        </mesh>
        <mesh position={[0, -0.5, 0.53]}>
          <boxGeometry args={[span, 0.96, 0.04]} />
          <meshLambertMaterial color={STEEL} />
        </mesh>
        {customers.map((x, i) => (
          <Customer3D
            key={x.id}
            look={lookFor(x.characterId)}
            mood={x.mood}
            x={slotX(i, slots)}
            alert={alerts.includes(x.id)}
            done={
              x.state === "served"
                ? "served"
                : x.state === "left"
                  ? "left"
                  : undefined
            }
            capColor={capColor}
            reduceMotion={reduceMotion}
            seed={i * 1.7}
          />
        ))}
      </Canvas>
    </View>
  );
}
