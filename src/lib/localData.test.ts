import { describe, expect, it, vi } from "vitest";

// Stub các module native/env để test chạy được trong môi trường node.
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: vi.fn(async () => []),
    multiRemove: vi.fn(),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}));

vi.mock("./supabase", () => ({
  supabase: {
    auth: {
      signOut: vi.fn(),
      getSession: vi.fn(),
    },
  },
}));

vi.mock("../stock/api", () => ({ clearMovementCaches: vi.fn() }));

const mockUnregisterPush = vi.hoisted(() =>
  vi.fn(async (): Promise<void> => {})
);
vi.mock("../push/push", () => ({ unregisterPush: mockUnregisterPush }));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearMovementCaches } from "../stock/api";
import { supabase } from "./supabase";
import { clearLocalData, saveForUser, signOutAndClear } from "./localData";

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

  it("dọn lại sau khi đăng xuất: bản lưu ghi muộn trong lúc đăng xuất không sót lại", async () => {
    vi.mocked(AsyncStorage.getAllKeys).mockClear();
    vi.mocked(supabase.auth.signOut).mockImplementation(async () => {
      expect(AsyncStorage.getAllKeys).toHaveBeenCalledTimes(1);
      return { error: null };
    });
    await signOutAndClear();
    expect(AsyncStorage.getAllKeys).toHaveBeenCalledTimes(2);
  });

  it("hủy đăng ký push trước khi đăng xuất (còn phiên cho RPC)", async () => {
    mockUnregisterPush.mockClear();
    const order: string[] = [];
    let resolveUnregister!: () => void;
    mockUnregisterPush.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          order.push("unregisterPush:start");
          resolveUnregister = () => {
            order.push("unregisterPush:end");
            resolve();
          };
        })
    );
    vi.mocked(supabase.auth.signOut).mockImplementationOnce(async () => {
      order.push("signOut");
      return { error: null };
    });

    const pending = signOutAndClear();
    await vi.waitFor(
      () => {
        expect(mockUnregisterPush).toHaveBeenCalledTimes(1);
      },
      { timeout: 100 }
    );
    expect(order).toEqual(["unregisterPush:start"]);

    resolveUnregister();
    await pending;

    expect(order).toEqual([
      "unregisterPush:start",
      "unregisterPush:end",
      "signOut",
    ]);
  });
});

describe("saveForUser", () => {
  const session = (id: string | null) =>
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: id ? { user: { id } } : null },
      error: null,
    } as never);

  it("ghi và xóa khi phiên còn đúng người", async () => {
    session("u1");
    await saveForUser("u1", "cys.home:u1", "{}");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("cys.home:u1", "{}");
    await saveForUser("u1", "cys.home:u1", null);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith("cys.home:u1");
  });

  it("đã đăng xuất hoặc đổi người thì không ghi (request về muộn)", async () => {
    vi.mocked(AsyncStorage.setItem).mockClear();
    session(null);
    await saveForUser("u1", "cys.home:u1", "{}");
    session("u2");
    await saveForUser("u1", "cys.home:u1", "{}");
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it("lỗi bộ nhớ máy không ném ra", async () => {
    session("u1");
    vi.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("đầy"));
    await expect(saveForUser("u1", "k", "{}")).resolves.toBeUndefined();
  });
});
