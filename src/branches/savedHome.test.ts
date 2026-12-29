import { describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn() },
}));
vi.mock("../lib/localData", () => ({
  SAVED_HOME_PREFIX: "cys.home:",
  saveForUser: vi.fn(),
}));

import { parseSavedHome, type SavedHome } from "./savedHome";

const home: SavedHome = {
  branch: { branch_id: "b1", branch_name: "Quán Mẫu", is_sample: true },
  isAdmin: true,
  ownerBranches: [
    { branch_id: "b2", branch_name: "Quán Hai", is_sample: false },
  ],
};

describe("parseSavedHome", () => {
  it("đọc lại đúng bản đã lưu", () => {
    expect(parseSavedHome(JSON.stringify(home))).toEqual(home);
    const staff = { ...home, isAdmin: false, ownerBranches: null };
    expect(parseSavedHome(JSON.stringify(staff))).toEqual(staff);
  });
  it("trống, hỏng hay sai kiểu thì null", () => {
    expect(parseSavedHome(null)).toBeNull();
    expect(parseSavedHome("{không phải json")).toBeNull();
    expect(
      parseSavedHome(JSON.stringify({ ...home, branch: null }))
    ).toBeNull();
    expect(
      parseSavedHome(JSON.stringify({ ...home, isAdmin: "true" }))
    ).toBeNull();
    expect(
      parseSavedHome(JSON.stringify({ ...home, ownerBranches: [{}] }))
    ).toBeNull();
    expect(
      parseSavedHome(JSON.stringify({ ...home, ownerBranches: undefined }))
    ).toBeNull();
  });
  it("danh sách quán lưu từ bản cũ, chưa biết quán nào là Quán Mẫu, thì chờ tải lại", () => {
    const old = [{ branch_id: "b2", branch_name: "Quán Hai" }];
    expect(
      parseSavedHome(JSON.stringify({ ...home, ownerBranches: old }))
    ).toBeNull();
    const branch = { branch_id: "b1", branch_name: "Quán Một" };
    expect(
      parseSavedHome(JSON.stringify({ ...home, branch, ownerBranches: null }))
    ).not.toBeNull();
  });
});
