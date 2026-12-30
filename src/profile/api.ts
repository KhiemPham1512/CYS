import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { SAVED_PROFILE_PREFIX, saveForUser } from "../lib/localData";
import { saveError } from "../lib/saveError";
import { supabase } from "../lib/supabase";

export type Profile = { display_name: string | null; avatar: string | null };

// Hồ sơ gần nhất (bộ nhớ + lưu máy): vào màn hiện ngay ảnh/tên, không lóe chữ viết tắt trong lúc chờ mạng.
// Bản lưu máy xóa khi đăng xuất; bộ nhớ khóa theo userId nên người sau không thấy.
const cache = new Map<string, Profile>();
export const cachedProfile = (userId: string): Profile | undefined =>
  cache.get(userId);

function remember(userId: string, p: Profile) {
  cache.set(userId, p);
  void saveForUser(userId, SAVED_PROFILE_PREFIX + userId, JSON.stringify(p));
}

// Mở app: nạp bản lưu máy vào bộ nhớ để màn Menu dựng ra là có ảnh.
export async function primeProfile(userId: string): Promise<void> {
  try {
    const text = await AsyncStorage.getItem(SAVED_PROFILE_PREFIX + userId);
    const p = JSON.parse(text ?? "null") as Profile | null;
    if (p && !cache.has(userId))
      cache.set(userId, {
        display_name:
          typeof p.display_name === "string" ? p.display_name : null,
        avatar: typeof p.avatar === "string" ? p.avatar : null,
      });
  } catch {} // không đọc được: chờ mạng như trước
}

export async function loadProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, avatar")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const p = data ?? { display_name: null, avatar: null };
  remember(userId, p);
  return p;
}

export async function saveProfile(
  userId: string,
  profile: Profile
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: userId, ...profile });
  if (!error) remember(userId, profile);
  return { error: error ? saveError(error) : null };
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
