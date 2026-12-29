import { describe, expect, it } from "vitest";
import { itemsAt } from "../play/zones/logic";
import { COUNTER_Y, CUP_SIZE } from "./bench";
import { cupPlace } from "./cupPlace";
import { PEARL_CUP, pearlLayout, pearlWorld } from "./pearl";
import { BENCH_ZONE, cameraFor, PEARL_Z, projectToScreen } from "./rig";

const SCENES = [
  [390, 209],
  [360, 165],
  [390, 420],
] as const;

describe("pearlLayout", () => {
  it("đủ món của bàn trân châu: 2 nồi ủ hàng sau, 3 khay inox hàng trước", () => {
    const { slots } = pearlLayout();
    expect(slots.map((p) => p.item).sort()).toEqual(
      itemsAt("ban_tran_chau").sort()
    );
    const at = (id: string) => slots.find((p) => p.item === id)!;
    expect(at("tc_cu_nang").shape).toBe("pot");
    expect(at("tc_duong_den").shape).toBe("pot");
    expect(at("tc_cu_nang").x).toBeLessThan(at("tc_duong_den").x);
    for (const id of ["tc_khoai_mon", "tc_ngu_sac", "banh_vuong"]) {
      expect(at(id).shape).toBe("tray");
      expect(at(id).z).toBeGreaterThan(at("tc_cu_nang").z);
    }
  });

  it("không món nào chạm nhau, chạm ly hay lòi khỏi bàn", () => {
    const { slots, table } = pearlLayout();
    const cup = { x: PEARL_CUP.x, z: PEARL_CUP.z, w: 0.3, d: 0.3 };
    const boxes = [...slots, cup];
    for (const a of boxes) {
      expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(table.width / 2);
      expect(Math.abs(a.z) + a.d / 2).toBeLessThanOrEqual(table.depth / 2);
      for (const b of boxes) {
        if (a === b) continue;
        const apart =
          Math.abs(a.x - b.x) >= (a.w + b.w) / 2 ||
          Math.abs(a.z - b.z) >= (a.d + b.d) / 2;
        expect(apart).toBe(true);
      }
    }
  });
});

describe("khung nhìn bàn trân châu", () => {
  it.each(SCENES)(
    "cảnh %i × %i: trái phải đúng như bố cục, mọi món và ly nằm trong khung",
    (w, h) => {
      const pose = cameraFor(w / h, BENCH_ZONE, true);
      const at = (x: number, y: number, z: number) =>
        projectToScreen(pearlWorld(x, y, z), pose, w, h);
      const { slots } = pearlLayout();
      const pot = (id: string) => slots.find((p) => p.item === id)!;
      expect(at(pot("tc_cu_nang").x, 1, 0).x).toBeLessThan(
        at(pot("tc_duong_den").x, 1, 0).x
      );
      for (const s of slots) {
        for (const sx of [-1, 1]) {
          const top = at(s.x + (sx * s.w) / 2, COUNTER_Y + s.h, s.z - s.d / 2);
          const low = at(s.x + (sx * s.w) / 2, COUNTER_Y, s.z + s.d / 2);
          for (const q of [top, low]) {
            expect(q.x).toBeGreaterThanOrEqual(0);
            expect(q.x).toBeLessThanOrEqual(w);
            expect(q.y).toBeGreaterThanOrEqual(0);
            expect(q.y).toBeLessThanOrEqual(h);
          }
        }
      }
      const { scale } = cupPlace(w / h, BENCH_ZONE, true);
      const rim = at(
        PEARL_CUP.x + CUP_SIZE.L.top * scale,
        COUNTER_Y + CUP_SIZE.L.height * scale,
        PEARL_CUP.z
      );
      const foot = at(PEARL_CUP.x, COUNTER_Y, PEARL_CUP.z);
      for (const q of [rim, foot]) {
        expect(q.x).toBeLessThan(w);
        expect(q.y).toBeGreaterThan(0);
        expect(q.y).toBeLessThan(h);
      }
    }
  );

  it("cảnh Dễ 390 × 209: mỗi món đủ to để chạm (ít nhất 40 px bề ngang, 34 px bề cao)", () => {
    const pose = cameraFor(390 / 209, BENCH_ZONE, true);
    for (const s of pearlLayout().slots) {
      const at = (x: number, y: number, z: number) =>
        projectToScreen(pearlWorld(x, y, z), pose, 390, 209);
      const y = COUNTER_Y + s.h;
      expect(
        at(s.x + s.w / 2, y, s.z).x - at(s.x - s.w / 2, y, s.z).x
      ).toBeGreaterThanOrEqual(40);
      expect(
        at(s.x, COUNTER_Y, s.z + s.d / 2).y - at(s.x, y, s.z - s.d / 2).y
      ).toBeGreaterThanOrEqual(34);
    }
  });

  it("khu nào quay lưng cũng nhìn đúng bàn trân châu", () => {
    for (const zone of [0, 1, 2]) {
      const pose = cameraFor(1.6, zone, true);
      expect(pose).toEqual(cameraFor(1.6, BENCH_ZONE, true));
      expect(pose.lookAt[2]).toBeGreaterThan(pose.position[2]);
      expect(Math.abs(pose.lookAt[2] - PEARL_Z)).toBeLessThan(0.3);
    }
  });
});
