import AsyncStorage from "@react-native-async-storage/async-storage";
import { unregisterPush } from "../push/push";
import { clearMovementCaches } from "../stock/api";
import { supabase } from "./supabase";

export const SAVED_HOME_PREFIX = "cys.home:"; // quán + vai trò lần gần nhất
export const SAVED_PROFILE_PREFIX = "cys.profile:"; // tên + ảnh đại diện

// Xóa dữ liệu công việc trên máy khi đăng xuất để người sau trên máy chung không thấy dữ liệu cũ.
export const LOCAL_DATA_PREFIXES = [
  "count-draft:",
  "read-order:",
  "cys.orderer-names",
  SAVED_HOME_PREFIX,
  SAVED_PROFILE_PREFIX,
] as const;

export async function clearLocalData(
  storage: {
    getAllKeys(): Promise<readonly string[]>;
    multiRemove(keys: string[]): Promise<void>;
  } = AsyncStorage
): Promise<void> {
  // Dọn dữ liệu là nỗ lực tốt nhất, bỏ qua lỗi để không chặn quá trình đăng xuất.
  try {
    const keys = await storage.getAllKeys();
    const matched = keys.filter((key) =>
      LOCAL_DATA_PREFIXES.some((prefix) => key.startsWith(prefix))
    );
    if (matched.length === 0) return;
    await storage.multiRemove(matched);
  } catch {}
}

// Ghi (null = xóa) bản lưu của người đang đăng nhập. Request về muộn sau khi đã đăng xuất
// hoặc đổi người thì bỏ, không để lại dữ liệu cho người sau. Lỗi bộ nhớ máy thì bỏ qua.
export async function saveForUser(
  userId: string,
  key: string,
  value: string | null
): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== userId) return;
    await (value === null
      ? AsyncStorage.removeItem(key)
      : AsyncStorage.setItem(key, value));
  } catch {}
}

export async function signOutAndClear(scope?: "local"): Promise<void> {
  // Hủy token push trước khi signOut vì RPC cần phiên đăng nhập hiện tại.
  await Promise.all([
    clearLocalData(),
    clearMovementCaches(),
    unregisterPush(),
  ]);
  await supabase.auth.signOut(scope ? { scope } : undefined);
  await clearLocalData(); // bản lưu ghi trong lúc đang đăng xuất
}
