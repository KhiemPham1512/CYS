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
        id: "use",
        name: "Ghi dùng",
        importance: Notifications.AndroidImportance.DEFAULT,
      },
    ];
    await Promise.all([
      ...channels.map((c) =>
        Notifications.setNotificationChannelAsync(c.id, {
          name: c.name,
          importance: c.importance,
        })
      ),
      Notifications.deleteNotificationChannelAsync("update").catch(() => {}),
    ]);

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

export type PushTarget = "expiry";

function readPushKind(
  response: Notifications.NotificationResponse | null | undefined
): unknown {
  const req = response?.notification?.request;
  const trigger = req?.trigger as
    { remoteMessage?: { data?: Record<string, unknown> } } | null | undefined;
  return req?.content?.data?.kind ?? trigger?.remoteMessage?.data?.kind;
}

// Bấm thông báo đúng lúc app quay lại sau khi chạy ngầm lâu: màn chính dựng lại ngay sau đó
// (useResumeReset) làm mất lệnh mở, nên màn mới đăng ký trong vài giây vẫn được mở lại một lần.
// shortcut: màn chính dựng lại vì lý do khác (đổi người) trong 5 giây đó cũng mở Hạn dùng; tách theo nơi gọi khi có thêm loại mở màn.
const REOPEN_WINDOW_MS = 5_000;
let openedAt = 0;

export function onPushOpen(cb: (target: PushTarget) => void): () => void {
  if (Platform.OS === "android") {
    try {
      try {
        const last = Notifications.getLastNotificationResponse();
        if (
          readPushKind(last) === "expiry" ||
          Date.now() - openedAt < REOPEN_WINDOW_MS
        ) {
          openedAt = 0;
          cb("expiry");
          Notifications.clearLastNotificationResponse();
        }
      } catch {
        // Bỏ qua lỗi đọc thông báo khởi động app.
      }
      const sub = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          try {
            if (readPushKind(response) === "expiry") {
              openedAt = Date.now();
              cb("expiry");
              Notifications.clearLastNotificationResponse();
            }
          } catch {
            // Bỏ qua lỗi xử lý thông báo.
          }
        }
      );
      return () => {
        try {
          sub.remove();
        } catch {
          // Bỏ qua lỗi gỡ listener.
        }
      };
    } catch {
      return () => {};
    }
  }

  if (Platform.OS === "web") {
    try {
      if (typeof location !== "undefined") {
        const params = new URLSearchParams(location.search);
        if (params.get("open") === "expiry") {
          cb("expiry");
          if (typeof history !== "undefined") {
            history.replaceState(null, "", location.pathname);
          }
        }
      }
      const sw =
        typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
      if (!sw?.addEventListener) return () => {};
      const onMessage = (event: MessageEvent) => {
        const data = event?.data as
          { type?: unknown; kind?: unknown } | undefined;
        if (data?.type === "open" && data.kind === "expiry") {
          cb("expiry");
        }
      };
      sw.addEventListener("message", onMessage);
      return () => {
        try {
          sw.removeEventListener?.("message", onMessage);
        } catch {
          // Bỏ qua lỗi gỡ listener.
        }
      };
    } catch {
      return () => {};
    }
  }

  return () => {};
}
