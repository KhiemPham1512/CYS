import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearMovementCaches } from "../stock/api";
import { supabase } from "./supabase";

// Xóa dữ liệu công việc trên máy khi đăng xuất để người sau trên máy chung không thấy dữ liệu cũ.
export const LOCAL_DATA_PREFIXES = [
  "count-draft:",
  "read-order:",
  "cys.orderer-names",
  "cys.home:", // SAVED_HOME_PREFIX: quán + vai trò lần gần nhất
  "cys.profile:", // SAVED_PROFILE_PREFIX: tên + ảnh đại diện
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

export async function signOutAndClear(scope?: "local"): Promise<void> {
  await Promise.all([clearLocalData(), clearMovementCaches()]);
  await supabase.auth.signOut(scope ? { scope } : undefined);
}
