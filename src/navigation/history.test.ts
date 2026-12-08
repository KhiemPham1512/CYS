import { describe, expect, it } from "vitest";
import {
  MAX_HISTORY,
  navBack,
  navCloseHub,
  navGo,
  navReplace,
  navStart,
  navToggleHub,
  type NavState,
} from "./history";

const at = (s: NavState<string> | null) =>
  s && `${s.cur.view}${s.cur.hub ? "+hub" : ""}`;

describe("lịch sử nút quay lại", () => {
  it("lùi đúng chuỗi Tồn kho → Ghi dùng → Hub → Kiểm kho", () => {
    let s = navStart<string>("stock");
    s = navGo(s, { view: "use", hub: false });
    s = navGo(s, { view: "use", hub: true });
    s = navGo(s, { view: "count", hub: false });
    const trail: (string | null)[] = [];
    let b: NavState<string> | null = s;
    while (b) {
      b = navBack(b);
      trail.push(at(b));
    }
    expect(trail).toEqual(["use+hub", "use", "stock", null]);
  });

  it("hết lịch sử thì trả null (thoát app)", () => {
    expect(navBack(navStart<string>("stock"))).toBeNull();
  });

  it("bỏ qua bước trùng với hiện tại", () => {
    const s = navStart<string>("stock");
    expect(navGo(s, { view: "stock", hub: false })).toBe(s);
  });

  it("đóng Hub bằng nền mờ không để lại bước Hub", () => {
    let s = navGo(navStart<string>("stock"), { view: "use", hub: false });
    s = navCloseHub(navGo(s, { view: "use", hub: true }));
    expect(at(s)).toBe("use");
    expect(at(navBack(s))).toBe("stock");
  });

  it("lùi khi Hub mở mà Hub ở đáy lịch sử: đóng Hub, không thoát", () => {
    const s: NavState<string> = { cur: { view: "use", hub: true }, past: [] };
    expect(at(navBack(s))).toBe("use");
  });

  it("thay thế không thêm bước (Kiểm kho xong về Tồn kho)", () => {
    let s = navGo(navStart<string>("use"), { view: "count", hub: false });
    s = navReplace(s, "stock");
    expect(at(s)).toBe("stock");
    expect(at(navBack(s))).toBe("use");
  });

  it("thay thế về đúng màn ngay trước thì bỏ bước trùng (thoát Chế độ phát triển)", () => {
    let s = navGo(navStart<string>("stock"), { view: "dev", hub: false });
    s = navReplace(s, "stock");
    expect(s.past).toEqual([]);
    expect(navBack(s)).toBeNull();
  });

  it("bấm nút Hub: mở rồi đóng, không để lại bước", () => {
    const s = navGo(navStart<string>("stock"), { view: "use", hub: false });
    const open = navToggleHub(s);
    expect(at(open)).toBe("use+hub");
    expect(navToggleHub(open)).toEqual(s);
    expect(navCloseHub(s)).toBe(s);
  });

  it(`giữ tối đa ${MAX_HISTORY} bước`, () => {
    let s = navStart<string>("v0");
    for (let i = 1; i <= MAX_HISTORY + 10; i++)
      s = navGo(s, { view: `v${i}`, hub: false });
    expect(s.past).toHaveLength(MAX_HISTORY);
    expect(s.past.at(-1)?.view).toBe(`v${MAX_HISTORY + 9}`);
  });
});
