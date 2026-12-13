import { supabase } from "../lib/supabase";

export const VAPID_PUBLIC_KEY =
  "BP-Yp9UruXXF4mY5-aShduM3W94HaU_ReWyw6z2JlL_X2F1bXFWNlZW25wMrp4hB6GQpPcVUXuFADvKEH1P-t8I";

export type WebPushState =
  "unsupported" | "needs-install" | "denied" | "off" | "on";

function base64UrlToBytes(s: string) {
  const base64 =
    s.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function isIosDevice(nav: Navigator): boolean {
  const ua = nav.userAgent ?? "";
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1;
}

function isStandalone(nav: Navigator): boolean {
  const safariStandalone =
    (nav as Navigator & { standalone?: boolean }).standalone === true;
  const mediaStandalone =
    typeof matchMedia === "function" &&
    matchMedia("(display-mode: standalone)").matches;
  return safariStandalone || mediaStandalone;
}

function hasPushSupport(nav: Navigator): boolean {
  return (
    "serviceWorker" in nav &&
    Boolean(nav.serviceWorker) &&
    "PushManager" in globalThis &&
    typeof PushManager !== "undefined" &&
    "Notification" in globalThis &&
    typeof Notification !== "undefined"
  );
}

async function saveSubscription(sub: PushSubscription): Promise<void> {
  const j = sub.toJSON();
  const p_endpoint = j.endpoint;
  const p_p256dh = j.keys?.p256dh;
  const p_auth = j.keys?.auth;
  if (!p_endpoint || !p_p256dh || !p_auth) {
    throw new Error("Thông tin đăng ký thông báo không hợp lệ.");
  }
  const { error } = await supabase.rpc("register_web_push", {
    p_endpoint,
    p_p256dh,
    p_auth,
  });
  if (error) throw error;
}

/** Kiểm tra trạng thái Web Push hiện tại của trình duyệt. */
export async function webPushState(): Promise<WebPushState> {
  try {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (!nav) return "unsupported";
    if (!hasPushSupport(nav)) {
      return isIosDevice(nav) && !isStandalone(nav)
        ? "needs-install"
        : "unsupported";
    }
    if (Notification.permission === "denied") return "denied";
    if (Notification.permission === "granted") {
      const reg = await nav.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager?.getSubscription();
      return sub ? "on" : "off";
    }
    return "off";
  } catch {
    return "off";
  }
}

/** Xin quyền và bật Web Push từ thao tác bấm nút của người dùng. */
export async function enableWebPush(): Promise<WebPushState> {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (!nav || !hasPushSupport(nav)) {
    return webPushState();
  }

  // Gọi requestPermission ngay đầu sự kiện bấm để iOS Safari chấp nhận cử chỉ người dùng.
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
  if (permission !== "granted") return "off";

  try {
    const reg = await nav.serviceWorker.register("/sw.js");
    await nav.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY),
      }));
    await saveSubscription(sub);
    return "on";
  } catch {
    throw new Error("Không bật được thông báo. Kiểm tra mạng rồi thử lại.");
  }
}

/** Đồng bộ lại subscription hiện có cho tài khoản đang đăng nhập mà không hỏi lại quyền. */
export async function refreshWebPush(): Promise<void> {
  try {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (!nav || !hasPushSupport(nav)) return;
    if (Notification.permission !== "granted") return;
    const reg = await nav.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await saveSubscription(sub);
  } catch {
    // Bỏ qua lỗi để không ảnh hưởng luồng đăng nhập.
  }
}

/** Hủy liên kết thiết bị web trên server khi đăng xuất, giữ nguyên subscription trình duyệt. */
export async function unregisterWebPush(): Promise<void> {
  try {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (!nav || !hasPushSupport(nav)) return;
    const reg = await nav.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub?.endpoint) return;
    await supabase.rpc("unregister_push_device", { p_token: sub.endpoint });
  } catch {
    // Bỏ qua lỗi để không chặn quá trình đăng xuất.
  }
}
