import { describe, expect, it } from "vitest";
import type { SystemUser } from "../users/api";
import { splitSystemUsers, visibleUsers } from "./systemUsers";

const u = (
  email: string,
  branch_id: string,
  flags: Partial<SystemUser> = {}
): SystemUser => ({
  user_id: email,
  email,
  branch_id,
  is_admin: false,
  is_locked: false,
  is_owner: false,
  created_at: "2026-12-01T00:00:00Z",
  ...flags,
});

const names: Record<string, string> = { a: "Quán An", b: "Quán Bình" };
const nameOf = (id: string) => names[id] ?? "";

const users = [
  u("boss@example.test", "a", { is_owner: true }),
  u("boss2@example.test", "b", { is_owner: true, is_admin: true }),
  u("zed@example.test", "a"),
  u("amy@example.test", "b", { is_admin: true }),
  u("ann@example.test", "a", { is_admin: true }),
];
const emails = (list: SystemUser[]) => list.map((x) => x.email);

describe("splitSystemUsers", () => {
  it("tách Quản trị cấp cao ra riêng, không thuộc Chi nhánh", () => {
    const r = splitSystemUsers(users, nameOf, { branch: null, role: "all" });
    expect(emails(r.owners)).toEqual([
      "boss@example.test",
      "boss2@example.test",
    ]);
    expect(emails(r.members)).toEqual([
      "ann@example.test",
      "zed@example.test",
      "amy@example.test",
    ]);
  });

  it("lọc theo Chi nhánh không ảnh hưởng mục Quản trị cấp cao", () => {
    const r = splitSystemUsers(users, nameOf, { branch: "b", role: "all" });
    expect(emails(r.members)).toEqual(["amy@example.test"]);
    expect(r.owners).toHaveLength(2);
  });

  it("lọc theo vai trò", () => {
    const admins = splitSystemUsers(users, nameOf, {
      branch: null,
      role: "admin",
    });
    expect(emails(admins.members)).toEqual([
      "ann@example.test",
      "amy@example.test",
    ]);
    const staff = splitSystemUsers(users, nameOf, {
      branch: "a",
      role: "staff",
    });
    expect(emails(staff.members)).toEqual(["zed@example.test"]);
  });
});

describe("visibleUsers", () => {
  it("bỏ người của quán mình không thấy, nhưng luôn giữ Quản trị cấp cao", () => {
    expect(emails(visibleUsers(users, [{ branch_id: "a" }]))).toEqual([
      "boss@example.test",
      "boss2@example.test",
      "zed@example.test",
      "ann@example.test",
    ]);
  });
});
