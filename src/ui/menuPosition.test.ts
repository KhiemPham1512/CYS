import { describe, expect, it } from "vitest";
import { menuPosition, type Rect } from "./menuPosition";

const VIEWPORT = { width: 1200, height: 800 };
const MENU = { width: 220, height: 150 };

describe("menuPosition", () => {
  it("đặt dưới nút và canh mép phải khi còn chỗ rộng", () => {
    const anchor: Rect = { x: 500, y: 100, width: 44, height: 44 };
    expect(menuPosition(anchor, MENU, VIEWPORT)).toEqual({
      top: 148,
      left: 324,
    });
  });

  it("giữ ở dưới khi chạm đúng mép đáy cho phép", () => {
    const anchor: Rect = { x: 500, y: 594, width: 44, height: 44 };
    expect(menuPosition(anchor, MENU, VIEWPORT)).toEqual({
      top: 642,
      left: 324,
    });
  });

  it("lật lên trên nút khi tràn đáy", () => {
    const anchor: Rect = { x: 500, y: 700, width: 44, height: 44 };
    expect(menuPosition(anchor, MENU, VIEWPORT)).toEqual({
      top: 546,
      left: 324,
    });
  });

  it("kẹp left về margin khi nút ở sát mép trái", () => {
    const anchor: Rect = { x: 20, y: 100, width: 44, height: 44 };
    expect(menuPosition(anchor, MENU, VIEWPORT)).toEqual({
      top: 148,
      left: 8,
    });
  });

  it("kẹp left vào trong khung khi nút ở sát hoặc vượt mép phải", () => {
    const anchor: Rect = { x: 1160, y: 100, width: 44, height: 44 };
    expect(menuPosition(anchor, MENU, VIEWPORT)).toEqual({
      top: 148,
      left: 972,
    });
  });

  it("kẹp top về margin khi menu cao hơn khung", () => {
    const anchor: Rect = { x: 500, y: 300, width: 44, height: 44 };
    expect(
      menuPosition(
        anchor,
        { width: 220, height: 600 },
        { width: 1200, height: 500 }
      )
    ).toEqual({
      top: 8,
      left: 324,
    });
  });

  it("đặt left bằng margin khi menu rộng hơn khung", () => {
    const anchor: Rect = { x: 100, y: 100, width: 44, height: 44 };
    expect(
      menuPosition(
        anchor,
        { width: 400, height: 150 },
        { width: 320, height: 800 }
      )
    ).toEqual({
      top: 148,
      left: 8,
    });
    // Đủ rộng hơn khoảng trừ hai lề cũng phải giữ tối thiểu ở lề trái.
    expect(
      menuPosition(
        anchor,
        { width: 310, height: 150 },
        { width: 320, height: 800 }
      )
    ).toEqual({
      top: 148,
      left: 8,
    });
  });

  it("tôn trọng tham số margin tùy chỉnh", () => {
    const anchor: Rect = { x: 10, y: 10, width: 40, height: 40 };
    expect(
      menuPosition(
        anchor,
        { width: 200, height: 100 },
        { width: 800, height: 600 },
        16
      )
    ).toEqual({
      top: 54,
      left: 16,
    });
  });
});
