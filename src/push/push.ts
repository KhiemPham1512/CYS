import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";
import { refreshWebPush, unregisterWebPush } from "./webPush";

const UNREGISTER_TIMEOUT_MS = 3000;

let handlerConfigured = false;
let rememberedToken: string | null = null;

async function registerToken(token: unknown): Promise<void> {
  if (typeof token !== "string") return;
  rememberedToken = token;
  try {
    await supabase.rpc("register_push_device", { p_token: token });
  } catch {
    // Nỗ lực tốt nhất; không log token để tránh lộ định danh thiết bị.
  }
}

export async function registerPush(): Promise<void> {
  if (Platform.OS === "web") {
    return refreshWebPush();
  }
  if (Platform.OS !== "android") return;
  try {
    if (!handlerConfigured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      handlerConfigured = true;
    }

    // Tạo sẵn 3 kênh để người dùng tự tắt/bật từng loại trong Cài đặt Android.
    const channels = [
      {
        id: "shift",
        name: "Bàn giao ca",
        importance: Notifications.AndroidImportance.HIGH,
      },
      {
        id: "expiry",
        name: "Hạn dùng",
        importance: Notifications.AndroidImportance.DEFAULT,
      },
      {
        id: "update",
        name: "Bản cập nhật",
        importance: Notifications.AndroidImportance.DEFAULT,
      },
    ];
    await Promise.all(
      channels.map((c) =>
        Notifications.setNotificationChannelAsync(c.id, {
          name: c.name,
          importance: c.importance,
        })
      )
    );

    let perm = await Notifications.getPermissionsAsync();
    if (perm.status !== "granted") {
      if (!perm.canAskAgain) return;
      perm = await Notifications.requestPermissionsAsync();
      if (perm.status !== "granted") return;
    }

    const { data } = await Notifications.getDevicePushTokenAsync();
    await registerToken(data);
  } catch {
    // Bỏ qua lỗi để không ảnh hưởng luồng vào app.
  }
}

export function watchPushToken(): () => void {
  if (Platform.OS !== "android") return () => {};
  try {
    const sub = Notifications.addPushTokenListener((token) => {
      void registerToken(token.data);
    });
    return () => {
      sub.remove();
    };
  } catch {
    return () => {};
  }
}

export async function unregisterPush(): Promise<void> {
  if (Platform.OS !== "android" && Platform.OS !== "web") return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const work =
      Platform.OS === "web"
        ? (async () => {
            try {
              await unregisterWebPush();
            } catch {
              // Bỏ qua lỗi để không chặn quá trình đăng xuất.
            }
          })()
        : (async () => {
            try {
              let token = rememberedToken;
              rememberedToken = null;
              if (!token) {
                const { data } = await Notifications.getDevicePushTokenAsync();
                if (typeof data === "string") token = data;
              }
              if (!token) return;
              await supabase.rpc("unregister_push_device", { p_token: token });
            } catch {
              // Bỏ qua lỗi để không chặn quá trình đăng xuất.
            }
          })();
    // Giới hạn thời gian chờ để đăng xuất không bị treo khi mất mạng.
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, UNREGISTER_TIMEOUT_MS);
    });
    await Promise.race([work, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
