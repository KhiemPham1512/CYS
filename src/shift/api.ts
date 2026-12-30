import AsyncStorage from "@react-native-async-storage/async-storage";
import { File } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { saveError } from "../lib/saveError";
import { subscribeTables } from "../lib/subscribeTables";
import { supabase } from "../lib/supabase";
import { initialsOf } from "../profile/name";
import {
  expiredNames,
  imageFormat,
  isGif,
  MAX_IMAGE_BYTES,
  resizeFor,
  SHIFT_IMAGE_BUCKET,
  shiftImagePath,
  urlsToSign,
  type ImageFormat,
  type SignedUrl,
} from "./images";
import { buildTimeline, type ShiftEvent } from "./timeline";

export const MAX_MESSAGE = 1000;
const LIMIT = 1000; // giới hạn dòng mỗi lần của PostgREST

// Dòng thời gian Bàn giao ca trong [since, until). Ghi dùng bị hủy luôn cùng ngày nên khoảng theo ngày đủ cặp use/void.
// shortcut: mỗi bảng tối đa 1000 dòng mới nhất mỗi khoảng; quán đông hơn thì chia khoảng nhỏ hơn hoặc tải theo trang.
export async function loadShiftEvents(
  branchId: string,
  since: string,
  until?: string
): Promise<ShiftEvent[]> {
  const end = until ?? "infinity";
  const [movements, inUse, messages] = await Promise.all([
    supabase
      .from("stock_movements")
      .select("id, kind, item_id, qty, voids_id, created_by, created_at")
      .eq("branch_id", branchId)
      .in("kind", ["use", "void"])
      .gte("created_at", since)
      .lt("created_at", end)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("in_use")
      .select("id, item_id, ended_at, ended_reason")
      .eq("branch_id", branchId)
      .eq("ended_reason", "replaced")
      .gte("ended_at", since)
      .lt("ended_at", end)
      .order("ended_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("shift_messages")
      .select("id, body, image_path, created_by, created_at")
      .eq("branch_id", branchId)
      .gte("created_at", since)
      .lt("created_at", end)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);
  const error = movements.error ?? inUse.error ?? messages.error;
  if (error) throw error;
  return buildTimeline({
    movements: movements.data ?? [],
    inUse: inUse.data ?? [],
    messages: messages.data ?? [],
  });
}

export async function sendShiftMessage(
  branchId: string,
  text: string
): Promise<{ error: string | null }> {
  const body = text.trim();
  if (!body) return { error: "Chưa nhập nội dung." };
  if (body.length > MAX_MESSAGE)
    return { error: `Tin nhắn tối đa ${MAX_MESSAGE} ký tự.` };
  const { error } = await supabase
    .from("shift_messages")
    .insert({ branch_id: branchId, body });
  return { error: error ? saveError(error, "gửi") : null };
}

// Chỉ Quản trị quán xóa được (RLS); người khác xóa thì DB bỏ qua, không báo lỗi.
// Tin có ảnh thì xóa luôn file; xóa file lỗi thì bỏ qua (lần dọn ảnh quá 7 ngày sẽ xóa).
export async function deleteShiftMessage(
  id: string,
  image?: string
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .from("shift_messages")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return { error: saveError(error, "xóa") };
  if (data.length === 0) return { error: "Không có quyền xóa tin này." };
  if (image)
    void supabase.storage
      .from(SHIFT_IMAGE_BUCKET)
      .remove([image])
      .catch(() => {});
  return { error: null };
}

export type PickedImage = { bytes: Uint8Array; format: ImageFormat };

const readBytes = async (uri: string): Promise<Uint8Array> =>
  Platform.OS === "web"
    ? new Uint8Array(await (await fetch(uri)).arrayBuffer())
    : new File(uri).bytes();

// Chọn một ảnh từ máy. GIF (sticker) giữ nguyên file; ảnh khác thu cạnh dài về 1280px, JPEG (~200 KB).
// null nếu hủy; lỗi đọc file ném ra.
export async function pickShiftImage(): Promise<
  PickedImage | { error: string } | null
> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1, // không nén lại ở bước chọn: Android sẽ đổi GIF thành ảnh tĩnh
  });
  const asset = res.canceled ? undefined : res.assets[0];
  if (!asset) return null;
  const format = imageFormat(asset.mimeType, asset.uri);
  if (format === "gif") {
    const bytes = await readBytes(asset.uri);
    if (!isGif(bytes)) return { error: "Không đọc được ảnh này." };
    if (bytes.length > MAX_IMAGE_BYTES)
      return { error: "Ảnh động quá lớn (tối đa 3 MB)." };
    return { bytes, format };
  }
  const resize = resizeFor(asset.width, asset.height);
  const out = await ImageManipulator.manipulateAsync(
    asset.uri,
    resize ? [{ resize }] : [],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
  );
  const bytes = await readBytes(out.uri);
  if (bytes.length > MAX_IMAGE_BYTES)
    return { error: "Ảnh quá lớn (tối đa 3 MB)." };
  return { bytes, format };
}

// Tải ảnh lên thư mục của quán rồi gửi tin chỉ có ảnh. Gửi tin lỗi thì file mồ côi tự bị dọn sau 7 ngày.
export async function sendShiftImage(
  branchId: string,
  image: PickedImage
): Promise<{ error: string | null }> {
  const path = shiftImagePath(branchId, image.format);
  const up = await supabase.storage
    .from(SHIFT_IMAGE_BUCKET)
    .upload(path, image.bytes, {
      contentType: image.format === "gif" ? "image/gif" : "image/jpeg",
      upsert: false,
    });
  if (up.error) return { error: "Không gửi được ảnh. Kiểm tra mạng." };
  const { error } = await supabase
    .from("shift_messages")
    .insert({ branch_id: branchId, image_path: path });
  return { error: error ? saveError(error, "gửi") : null };
}

// Link xem ảnh (bucket riêng tư) giữ trong bộ nhớ để realtime tải lại không làm ảnh tải lại.
const signed = new Map<string, SignedUrl>();
const SIGN_SECONDS = 6 * 60 * 60;

export async function signShiftImages(
  paths: string[]
): Promise<Map<string, string | null>> {
  const need = urlsToSign(paths, signed, Date.now());
  if (need.length > 0) {
    const expiresAt = Date.now() + SIGN_SECONDS * 1000;
    const { data } = await supabase.storage
      .from(SHIFT_IMAGE_BUCKET)
      .createSignedUrls(need, SIGN_SECONDS);
    for (const r of data ?? [])
      if (r.path && r.signedUrl)
        signed.set(r.path, { url: r.signedUrl, expiresAt });
  }
  // null = không xin được link (file đã bị xóa hoặc lỗi): khung báo "Không tải được ảnh" thay vì chờ mãi.
  return new Map(paths.map((p) => [p, signed.get(p)?.url ?? null]));
}

// Ảnh giữ 7 ngày: mở Bàn giao ca thì máy thành viên xóa ảnh quá hạn của quán (RLS chỉ cho xóa ảnh quá 7 ngày).
// Mỗi quán một lần mỗi lần mở app; lỗi (mạng, máy chủ) thì lần mở khung sau dọn lại.
// shortcut: mỗi lần mở app dọn tối đa 100 ảnh cũ nhất mỗi quán; quán gửi > 100 ảnh/ngày thì lặp list/remove trong hàm.
const cleaned = new Set<string>();
export async function cleanupShiftImages(
  branchId: string,
  nowIso: string
): Promise<void> {
  if (cleaned.has(branchId)) return;
  cleaned.add(branchId);
  try {
    const bucket = supabase.storage.from(SHIFT_IMAGE_BUCKET);
    const list = await bucket.list(branchId, {
      limit: 100,
      sortBy: { column: "created_at", order: "asc" },
    });
    if (list.error) throw list.error;
    const names = expiredNames(branchId, list.data, nowIso);
    if (names.length === 0) return;
    const { error } = await bucket.remove(names);
    if (error) throw error;
  } catch {
    cleaned.delete(branchId);
  }
}

// Tên + ảnh đại diện của người cùng Chi nhánh; chưa đặt tên thì email, chưa có ảnh thì chữ cái đầu.
export type ShiftPerson = {
  name: string;
  avatar: string | null;
  initials: string;
};

export async function loadShiftPeople(
  branchId: string
): Promise<Map<string, ShiftPerson>> {
  const [emails, profiles] = await Promise.all([
    supabase.rpc("branch_member_emails", { p_branch_id: branchId }),
    supabase.from("profiles").select("user_id, display_name, avatar"),
  ]);
  if (emails.error) throw emails.error;
  const byUser = new Map((profiles.data ?? []).map((p) => [p.user_id, p]));
  return new Map(
    (emails.data ?? []).map((r) => {
      const p = byUser.get(r.user_id);
      const name = p?.display_name ?? null;
      return [
        r.user_id,
        {
          name: name ?? r.email,
          avatar: p?.avatar ?? null,
          initials: initialsOf(name, r.email),
        },
      ];
    })
  );
}

// shortcut: realtime không lọc được sự kiện xóa theo branch_id, nên tin bị Quản trị xóa chỉ biến mất ở máy khác
// khi tải lại; cần ngay thì nghe thêm DELETE không lọc (chỉ nhận id).
export function subscribeShift(
  branchId: string,
  onChange: () => void
): () => void {
  return subscribeTables(
    "shift",
    branchId,
    ["stock_movements", "in_use", "shift_messages"],
    onChange
  );
}

// Mốc "đã xem" lưu trên máy theo Người dùng + Chi nhánh (không cần bảng). Lỗi đọc/ghi bỏ qua: chỉ ảnh hưởng số chưa đọc.
const seenKey = (userId: string, branchId: string) =>
  `shift-seen:${userId}:${branchId}`;

export async function loadLastSeen(
  userId: string,
  branchId: string
): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(seenKey(userId, branchId));
  } catch {
    return null;
  }
}

export async function saveLastSeen(
  userId: string,
  branchId: string,
  at: string
): Promise<void> {
  try {
    await AsyncStorage.setItem(seenKey(userId, branchId), at);
  } catch {
    // bỏ qua
  }
}
