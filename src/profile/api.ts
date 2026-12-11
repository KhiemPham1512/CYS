import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabase";

export type Profile = { display_name: string | null; avatar: string | null };

// Hồ sơ đã tải trong lần mở app này: vào lại màn hiện ngay ảnh/tên, không lóe chữ viết tắt trong lúc chờ mạng.
// shortcut: chỉ trong bộ nhớ (mở app lần đầu vẫn chờ mạng), không xóa khi đăng xuất (khóa theo userId); cần nhanh từ lần đầu thì lưu máy.
const cache = new Map<string, Profile>();
export const cachedProfile = (userId: string): Profile | undefined =>
  cache.get(userId);

export async function loadProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, avatar")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const p = data ?? { display_name: null, avatar: null };
  cache.set(userId, p);
  return p;
}

export async function saveProfile(
  userId: string,
  profile: Profile
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: userId, ...profile });
  if (!error) cache.set(userId, profile);
  return { error: error ? "Không lưu được. Kiểm tra mạng." : null };
}

// Chọn ảnh, cắt vuông, thu về 128px JPEG (vài KB) để lưu thẳng trong bảng; null nếu huỷ.
export async function pickAvatar(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (res.canceled || !res.assets[0]) return null;
  const out = await ImageManipulator.manipulateAsync(
    res.assets[0].uri,
    [{ resize: { width: 128, height: 128 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );
  return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
}
