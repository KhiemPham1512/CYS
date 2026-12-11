import { describe, expect, it, vi } from "vitest";

// Stub các module native/env để test chạy được trong môi trường node.
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: vi.fn(),
    multiRemove: vi.fn(),
  },
}));

vi.mock("./supabase", () => ({
  supabase: {
    auth: {
      signOut: vi.fn(),
    },
  },
}));

vi.mock("../stock/api", () => ({ clearMovementCaches: vi.fn() }));

import { clearMovementCaches } from "../stock/api";
import { supabase } from "./supabase";
import { clearLocalData, signOutAndClear } from "./localData";

describe("clearLocalData", () => {
  it("chỉ xóa các khóa dữ liệu cục bộ khớp tiền tố, giữ nguyên khóa khác", async () => {
    const storage = {
      getAllKeys: vi.fn(async () => [
        "count-draft:b1",
        "read-order:u1:b1",
        "cys.orderer-names",
        "cys.home:u1",
        "cys.profile:u1",
        "cys-theme",
        "shift-seen:u1:b1",
        "sb-xyz-auth-token",
      ]),
      multiRemove: vi.fn(async (_keys: string[]) => undefined),
    };

    await clearLocalData(storage);

    expect(storage.multiRemove).toHaveBeenCalledTimes(1);
    expect(storage.multiRemove).toHaveBeenCalledWith([
      "count-draft:b1",
      "read-order:u1:b1",
      "cys.orderer-names",
      "cys.home:u1",
      "cys.profile:u1",
    ]);
  });

  it("không gọi multiRemove khi không có khóa nào khớp", async () => {
    const storage = {
      getAllKeys: vi.fn(async () => [
        "cys-theme",
        "shift-seen:u1:b1",
        "sb-xyz-auth-token",
      ]),
      multiRemove: vi.fn(async (_keys: string[]) => undefined),
    };

    await clearLocalData(storage);

    expect(storage.multiRemove).not.toHaveBeenCalled();
  });

  it("không ném lỗi khi getAllKeys từ chối", async () => {
    const storage = {
      getAllKeys: vi.fn(async (): Promise<readonly string[]> => {
        throw new Error("read failed");
      }),
      multiRemove: vi.fn(async (_keys: string[]) => undefined),
    };

    await expect(clearLocalData(storage)).resolves.toBeUndefined();
    expect(storage.multiRemove).not.toHaveBeenCalled();
  });

  it("không ném lỗi khi multiRemove từ chối", async () => {
    const storage = {
      getAllKeys: vi.fn(async () => ["count-draft:b1"]),
      multiRemove: vi.fn(async (_keys: string[]): Promise<void> => {
        throw new Error("remove failed");
      }),
    };

    await expect(clearLocalData(storage)).resolves.toBeUndefined();
  });
});

describe("signOutAndClear", () => {
  it("xóa sổ kho lưu trên máy trước khi đăng xuất", async () => {
    await signOutAndClear();
    expect(clearMovementCaches).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
