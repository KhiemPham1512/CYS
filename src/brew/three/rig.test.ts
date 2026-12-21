import { describe, expect, it } from "vitest";
import {
  BENCH_ZONE,
  ZONE_X,
  ZONES,
  cameraFor,
  isSwipe,
  isSwipeDown,
  isSwipeUp,
  isTap,
  nextZone,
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
    expect(lanh.position).toEqual([-3.6, 2.2, 1.5]);
    expect(lanh.lookAt).toEqual([-3.6, 0.95, 0]);

    const da = cameraFor(1.6, 1, false);
    expect(da.position).toEqual([0, 2.2, 1.5]);
    expect(da.lookAt).toEqual([0, 0.95, 0]);

    const tra = cameraFor(1.6, 2, false);
    expect(tra.position).toEqual([3.6, 2.2, 1.5]);
    expect(tra.lookAt).toEqual([3.6, 0.95, 0]);
  });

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
