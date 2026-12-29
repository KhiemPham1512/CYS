import AsyncStorage from "@react-native-async-storage/async-storage";
import { SAVED_HOME_PREFIX, saveForUser } from "../lib/localData";
import type { Branch } from "./api";

// Quán và vai trò lần gần nhất của người đang đăng nhập: mở app lần sau vào màn chính ngay, rồi
// cập nhật ngầm. Chỉ để hiện; quyền vẫn do RLS, khóa tài khoản vẫn do useLockWatch kiểm.
export type SavedHome = {
  branch: Branch;
  isAdmin: boolean;
  ownerBranches: Branch[] | null; // Quản trị cấp cao trên web
};

const isBranch = (b: unknown): b is Branch =>
  typeof (b as Branch)?.branch_id === "string" &&
  typeof (b as Branch)?.branch_name === "string";

export function parseSavedHome(text: string | null): SavedHome | null {
  try {
    const v = JSON.parse(text ?? "null") as SavedHome | null;
    const owners = v?.ownerBranches;
    return v &&
      isBranch(v.branch) &&
      typeof v.isAdmin === "boolean" &&
      (owners === null ||
        (Array.isArray(owners) &&
          owners.every((b) => isBranch(b) && typeof b.is_sample === "boolean")))
      ? v
      : null;
  } catch {
    return null;
  }
}

export async function readSavedHome(userId: string): Promise<SavedHome | null> {
  try {
    return parseSavedHome(
      await AsyncStorage.getItem(SAVED_HOME_PREFIX + userId)
    );
  } catch {
    return null; // không đọc được bộ nhớ máy: chờ mạng như trước
  }
}

export function saveHome(userId: string, home: SavedHome | null): void {
  void saveForUser(
    userId,
    SAVED_HOME_PREFIX + userId,
    home && JSON.stringify(home)
  );
}
