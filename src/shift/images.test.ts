import { describe, expect, it } from "vitest";
import {
  expiredNames,
  imageExpired,
  imageFormat,
  isGif,
  resizeFor,
  shiftImagePath,
  urlsToSign,
} from "./images";

const NOW = "2026-12-13T05:00:00.000Z";
const daysAgo = (d: number) =>
  new Date(Date.parse(NOW) - d * 24 * 60 * 60 * 1000).toISOString();

describe("ảnh Bàn giao ca giữ 30 ngày", () => {
  it("tin quá 30 ngày thì ảnh coi như hết hạn", () => {
    expect(imageExpired(daysAgo(29), NOW)).toBe(false);
    expect(imageExpired(daysAgo(30.01), NOW)).toBe(true);
  });

  it("chỉ chọn file quá 30 ngày để xóa, kèm thư mục quán", () => {
    const files = [
      { name: "a.jpg", created_at: daysAgo(31) },
      { name: "b.gif", created_at: daysAgo(2) },
      { name: "c.jpg", created_at: null }, // thư mục con hoặc dòng lạ: bỏ qua
    ];
    expect(expiredNames("br1", files, NOW)).toEqual(["br1/a.jpg"]);
  });
});

describe("chuẩn bị ảnh trước khi gửi", () => {
  it("GIF giữ nguyên để còn chuyển động, ảnh khác đổi sang JPEG", () => {
    expect(imageFormat("image/gif", "file:///x/a.jpeg")).toBe("gif");
    expect(imageFormat(undefined, "file:///x/sticker.GIF")).toBe("gif");
    expect(imageFormat("image/png", "file:///x/a.png")).toBe("jpg");
    expect(imageFormat(null, "content://media/1")).toBe("jpg");
  });

  it("thu cạnh dài về 1280px, ảnh nhỏ giữ nguyên", () => {
    expect(resizeFor(4000, 3000)).toEqual({ width: 1280 });
    expect(resizeFor(3000, 4000)).toEqual({ height: 1280 });
    expect(resizeFor(800, 600)).toBeNull();
    expect(resizeFor(0, 0)).toBeNull();
  });

  it("nhận GIF thật theo byte đầu file", () => {
    expect(isGif(new TextEncoder().encode("GIF89a..."))).toBe(true);
    expect(isGif(new TextEncoder().encode("GIF87a"))).toBe(true);
    expect(isGif(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(false);
    expect(isGif(new Uint8Array())).toBe(false);
  });

  it("đường dẫn ảnh nằm trong thư mục quán, tên ngẫu nhiên khác nhau", () => {
    const a = shiftImagePath("00000000-0000-0000-0000-0000000000a1", "gif");
    const b = shiftImagePath("00000000-0000-0000-0000-0000000000a1", "jpg");
    // Cùng mẫu với check của bảng và policy Storage (migration 20261213100000).
    const re =
      /^00000000-0000-0000-0000-0000000000a1\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|gif)$/;
    expect(a).toMatch(re);
    expect(a.endsWith(".gif")).toBe(true);
    expect(b).toMatch(re);
    expect(a.slice(0, -4)).not.toBe(b.slice(0, -4));
  });
});

describe("link xem ảnh (bucket riêng tư)", () => {
  it("chỉ xin link cho ảnh chưa có link còn hạn ≥ 10 phút, bỏ trùng", () => {
    const now = Date.parse(NOW);
    const cache = new Map([
      ["p1", { url: "u1", expiresAt: now + 60 * 60 * 1000 }],
      ["p2", { url: "u2", expiresAt: now + 5 * 60 * 1000 }],
    ]);
    expect(urlsToSign(["p1", "p2", "p3", "p3"], cache, now)).toEqual([
      "p2",
      "p3",
    ]);
  });
});
