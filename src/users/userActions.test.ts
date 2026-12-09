import { describe, expect, it } from "vitest";
import { userActions } from "./userActions";

const ME = "u-self";
const OTHER = "u-other";

function makeUser(
  overrides: Partial<{
    user_id: string;
    is_admin: boolean;
    is_owner: boolean;
    is_locked: boolean;
  }> = {}
) {
  return {
    user_id: OTHER,
    is_admin: false,
    is_owner: false,
    is_locked: false,
    ...overrides,
  };
}

describe("userActions", () => {
  describe("Quản trị quán (branch_admin)", () => {
    it("cho đặt lại mật khẩu và khóa/mở khóa đối với Nhân viên", () => {
      expect(userActions("branch_admin", makeUser(), ME)).toEqual([
        "reset_password",
        "set_locked",
      ]);
      // Người đang bị khóa vẫn cần mục set_locked để mở khóa lại.
      expect(
        userActions("branch_admin", makeUser({ is_locked: true }), ME)
      ).toEqual(["reset_password", "set_locked"]);
    });

    it("không có thao tác với Quản trị quán khác", () => {
      expect(
        userActions("branch_admin", makeUser({ is_admin: true }), ME)
      ).toEqual([]);
    });

    it("chỉ cho tự đặt lại mật khẩu với chính mình", () => {
      expect(
        userActions(
          "branch_admin",
          makeUser({ user_id: ME, is_admin: true }),
          ME
        )
      ).toEqual(["reset_password"]);
    });

    it("không có thao tác với Quản trị cấp cao dù is_admin là false hay true", () => {
      expect(
        userActions("branch_admin", makeUser({ is_owner: true }), ME)
      ).toEqual([]);
      expect(
        userActions(
          "branch_admin",
          makeUser({ is_owner: true, is_admin: true }),
          ME
        )
      ).toEqual([]);
    });
  });

  describe("Quản trị cấp cao (owner)", () => {
    it("cho đủ ba thao tác đúng thứ tự với Nhân viên", () => {
      expect(userActions("owner", makeUser(), ME)).toEqual([
        "reset_password",
        "set_admin",
        "set_locked",
      ]);
    });

    it("cho đủ ba thao tác với Quản trị quán", () => {
      expect(userActions("owner", makeUser({ is_admin: true }), ME)).toEqual([
        "reset_password",
        "set_admin",
        "set_locked",
      ]);
    });

    it("cho đủ ba thao tác với Quản trị cấp cao khác", () => {
      expect(userActions("owner", makeUser({ is_owner: true }), ME)).toEqual([
        "reset_password",
        "set_admin",
        "set_locked",
      ]);
    });

    it("chỉ cho tự đặt lại mật khẩu với chính mình", () => {
      expect(
        userActions("owner", makeUser({ user_id: ME, is_owner: true }), ME)
      ).toEqual(["reset_password"]);
    });
  });
});
