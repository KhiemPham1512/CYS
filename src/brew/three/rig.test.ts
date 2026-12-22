import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  BENCH_ZONE,
  COLD_ZONE,
  TEA_ZONE,
  ZONE_X,
  ZONES,
  cameraFor,
  isSwipe,
  isSwipeDown,
  isSwipeUp,
  isTap,
  nextZone,
  projectToScreen,
} from "./rig";

describe("rig hằng số cảnh", () => {
  it("khai báo đúng 3 khu và tọa độ x tương ứng", () => {
    expect(ZONES).toEqual(["lanh", "da", "tra"]);
    expect(ZONE_X).toEqual([-3.6, 0, 3.6]);
    expect(BENCH_ZONE).toBe(1);
  });
});

describe("isTap", () => {
  it("đạt ở trong và tại biên 10", () => {
    expect(isTap(0, 0)).toBe(true);
    expect(isTap(10, 10)).toBe(true);
    expect(isTap(-10, -10)).toBe(true);
    expect(isTap(10, -10)).toBe(true);
  });

  it("không đạt khi bất kỳ trục nào tới 11", () => {
    expect(isTap(11, 0)).toBe(false);
    expect(isTap(0, 11)).toBe(false);
    expect(isTap(-11, 0)).toBe(false);
    expect(isTap(0, -11)).toBe(false);
    expect(isTap(11, 10)).toBe(false);
  });
});

describe("isSwipe", () => {
  it("đạt khi |dx| = 16 và |dy| = 10", () => {
    expect(isSwipe(16, 10)).toBe(true);
    expect(isSwipe(-16, -10)).toBe(true);
    expect(isSwipe(16, -10)).toBe(true);
  });

  it("không đạt khi |dx| = 16 nhưng |dy| = 11", () => {
    expect(isSwipe(16, 11)).toBe(false);
    expect(isSwipe(-16, 11)).toBe(false);
  });

  it("không đạt khi |dx| = 15", () => {
    expect(isSwipe(15, 0)).toBe(false);
    expect(isSwipe(-15, 0)).toBe(false);
  });
});

describe("nextZone", () => {
  it("chuyển khu theo hướng vuốt và kẹp trong [0, 2]", () => {
    expect(nextZone(1, -20)).toBe(2);
    expect(nextZone(1, 20)).toBe(0);
    expect(nextZone(0, -20)).toBe(1);
    expect(nextZone(2, 20)).toBe(1);
    expect(nextZone(0, 20)).toBe(0);
    expect(nextZone(2, -20)).toBe(2);
  });
});

describe("cameraFor", () => {
  it("đặt x theo zone và tọa độ nhìn mặc định về -z", () => {
    const lanh = cameraFor(1.6, 0, false);
    expect(lanh.position[0]).toBe(-3.6);
    expect(lanh.lookAt[0]).toBe(-3.6);

    const da = cameraFor(0.6, 1, false);
    expect(da.position).toEqual([0, 2.2, 1.5]);
    expect(da.lookAt).toEqual([0, 0.95, 0]);

    // Khu trà: camera riêng cao, nhìn gần thẳng xuống tủ mát nằm, lệch ngang ít (nhãn kiểm ở tea.test.ts).
    const tra = cameraFor(1.6, 2, false);
    expect(Math.abs(tra.position[0] - 3.6)).toBeLessThan(0.3);
    expect(tra.lookAt[0]).toBe(tra.position[0]);
    expect(tra.position[1]).toBeGreaterThan(da.position[1]);
    const drop = tra.position[1] - tra.lookAt[1];
    expect(drop).toBeGreaterThan(2 * (tra.position[2] - tra.lookAt[2]));
  });

  it("khu lạnh: camera ngang tầm kệ (thấp hơn Bàn đá), khung hẹp hơn để món trên kệ đủ to để chạm", () => {
    const lanh = cameraFor(1.1, 0, false);
    const da = cameraFor(1.1, 1, false);
    expect(lanh.position[1]).toBeLessThan(da.position[1]);
    expect(lanh.fov).toBeLessThan(da.fov);
    // Khung nằm ngang (Dễ có làn bong bóng): vẫn khớp đủ 3 tầng kệ, fov được thấp hơn 40.
    const wide = cameraFor(1.87, 0, false);
    expect(wide.fov).toBeLessThan(40);
    expect(wide.fov).toBeGreaterThan(cameraFor(3, 0, false).fov - 1e-9);
    expect(lanh.lookAt[0]).toBe(ZONE_X[0]);
    // Quay lưng luôn dùng khung mặc định.
    expect(cameraFor(1.1, 0, true).position).toEqual(
      cameraFor(1.1, 1, true).position.map((v, i) => (i === 0 ? ZONE_X[0] : v))
    );
  });

  it.each([360 / 165, 390 / 209, 360 / 260, 0.8])(
    "Bàn đá tỉ lệ %f: thấy trọn chồng ly ở kệ trên lẫn ly đang làm",
    (aspect) => {
      const pose = cameraFor(aspect, 1, false);
      const at = (p: [number, number, number]) =>
        projectToScreen(p, pose, aspect * 100, 100).y;
      expect(at([-0.15, 1.85, -0.55])).toBeGreaterThanOrEqual(-0.5);
      expect(at([0.65, 0.9, 0.35])).toBeLessThan(100);
    }
  );

  it("khi back = true nhìn về z = 3.2", () => {
    const backCam = cameraFor(1.6, 1, true);
    expect(backCam.position).toEqual([0, 2.2, 1.5]);
    expect(backCam.lookAt).toEqual([0, 0.95, 3.2]);
  });

  it("màn dọc có fov lớn hơn màn ngang và luôn kẹp trong [40, 80]", () => {
    const portrait = cameraFor(0.5, 1, false);
    const landscape = cameraFor(1.8, 1, false);
    expect(portrait.fov).toBeGreaterThan(landscape.fov);

    for (const aspect of [0.2, 0.5, 1, 1.8, 4]) {
      const { fov } = cameraFor(aspect, 1, false);
      expect(fov).toBeGreaterThanOrEqual(40);
      expect(fov).toBeLessThanOrEqual(80);
    }
  });
});

describe("isSwipeUp", () => {
  it("đạt khi kéo lên rõ rệt (dy = -16, |dx| nhỏ)", () => {
    expect(isSwipeUp(0, -16)).toBe(true);
    expect(isSwipeUp(10, -16)).toBe(true);
  });

  it("không đạt khi kéo xuống, kéo ngắn hoặc chéo nhiều", () => {
    expect(isSwipeUp(0, 16)).toBe(false);
    expect(isSwipeUp(0, -15)).toBe(false);
    expect(isSwipeUp(11, -16)).toBe(false);
  });
});

describe("isSwipeDown", () => {
  it("là gương của isSwipeUp", () => {
    expect(isSwipeDown(0, 16)).toBe(true);
    expect(isSwipeDown(0, -16)).toBe(false);
    expect(isSwipeDown(11, 16)).toBe(false);
  });
});

describe("projectToScreen", () => {
  function threeProject(
    p: readonly [number, number, number],
    pose: ReturnType<typeof cameraFor>,
    width: number,
    height: number
  ): { x: number; y: number } {
    const cam = new THREE.PerspectiveCamera(pose.fov, width / height, 0.1, 100);
    cam.position.set(pose.position[0], pose.position[1], pose.position[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
    cam.updateMatrixWorld();
    const v = new THREE.Vector3(p[0], p[1], p[2]).project(cam);
    return {
      x: ((v.x + 1) / 2) * width,
      y: ((1 - v.y) / 2) * height,
    };
  }

  it("chiếu lookAt vào đúng tâm màn và đúng chiều phải/trên", () => {
    const width = 390;
    const height = 420;
    const pose = cameraFor(width / height, BENCH_ZONE, false);
    const center = projectToScreen(pose.lookAt, pose, width, height);
    expect(center.x).toBeCloseTo(width / 2, 5);
    expect(center.y).toBeCloseTo(height / 2, 5);

    const [lx, ly, lz] = pose.lookAt;
    const right = projectToScreen([lx + 0.3, ly, lz], pose, width, height);
    const higher = projectToScreen([lx, ly + 0.3, lz], pose, width, height);
    expect(right.x).toBeGreaterThan(center.x);
    expect(higher.y).toBeLessThan(center.y);
  });

  it("khớp THREE.PerspectiveCamera sai số dưới 0.01 px ở cả 3 khu", () => {
    const width = 390;
    const height = 420;
    for (const zone of [COLD_ZONE, BENCH_ZONE, TEA_ZONE]) {
      const pose = cameraFor(width / height, zone, false);
      const [lx, ly, lz] = pose.lookAt;
      const points: readonly [number, number, number][] = [
        [lx, ly, lz],
        [lx + 0.4, ly + 0.2, lz - 0.1],
        [lx - 0.3, ly - 0.15, lz + 0.2],
      ];
      for (const p of points) {
        const got = projectToScreen(p, pose, width, height);
        const want = threeProject(p, pose, width, height);
        expect(Math.abs(got.x - want.x)).toBeLessThan(0.01);
        expect(Math.abs(got.y - want.y)).toBeLessThan(0.01);
      }
    }
  });
});
