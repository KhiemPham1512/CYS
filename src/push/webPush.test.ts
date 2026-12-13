import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockRpc = vi.hoisted(() => vi.fn());

vi.mock("../lib/supabase", () => ({ supabase: { rpc: mockRpc } }));

const FAKE_ENDPOINT = "https://fcm.googleapis.com/fcm/send/fake-endpoint-1";
const FAKE_P256DH = "BFakeP256dhKeyBase64Url";
const FAKE_AUTH = "FakeAuthSecretBase64Url";

async function loadWebPush() {
  vi.resetModules();
  return await import("./webPush");
}

function makeFakeSubscription(overrides?: {
  endpoint?: string;
  p256dh?: string;
  auth?: string;
}) {
  const endpoint = overrides?.endpoint ?? FAKE_ENDPOINT;
  const p256dh = overrides?.p256dh ?? FAKE_P256DH;
  const auth = overrides?.auth ?? FAKE_AUTH;
  return {
    endpoint,
    unsubscribe: vi.fn(async () => true),
    toJSON: vi.fn(() => ({
      endpoint,
      keys: {
        p256dh,
        auth,
      },
    })),
  };
}

function setupSupportedWeb(options?: {
  permission?: "default" | "granted" | "denied";
  requestPermissionResult?: "default" | "granted" | "denied";
  subscription?: ReturnType<typeof makeFakeSubscription> | null;
  hasRegistration?: boolean;
  onRequestPermission?: () => void;
  onRegister?: () => void;
}) {
  const createdSub = makeFakeSubscription();
  const currentSub =
    options && "subscription" in options ? options.subscription : null;

  const pushManager = {
    getSubscription: vi.fn(async () => currentSub),
    subscribe: vi.fn(async () => createdSub),
  };
  const registration = { pushManager };
  const hasRegistration = options?.hasRegistration ?? true;

  const serviceWorker = {
    getRegistration: vi.fn(async () =>
      hasRegistration ? registration : undefined
    ),
    register: vi.fn(async () => {
      options?.onRegister?.();
      return registration;
    }),
    ready: Promise.resolve(registration),
  };

  const NotificationMock = {
    permission: options?.permission ?? ("default" as const),
    requestPermission: vi.fn(async () => {
      options?.onRequestPermission?.();
      const next = options?.requestPermissionResult ?? "granted";
      NotificationMock.permission = next;
      return next;
    }),
  };

  vi.stubGlobal("navigator", {
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0",
    platform: "Win32",
    maxTouchPoints: 0,
    serviceWorker,
  });
  vi.stubGlobal("Notification", NotificationMock);
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false }))
  );

  return {
    serviceWorker,
    pushManager,
    NotificationMock,
    registration,
    createdSub,
  };
}

describe("webPush", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("iPhone Safari chưa thêm vào màn hình chính (thiếu PushManager) trả 'needs-install'", async () => {
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
      platform: "iPhone",
      maxTouchPoints: 5,
      standalone: false,
      serviceWorker: {},
    });
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false }))
    );

    const { webPushState } = await loadWebPush();
    await expect(webPushState()).resolves.toBe("needs-install");
  });

  it("desktop không hỗ trợ trả 'unsupported'", async () => {
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0",
      platform: "Win32",
      maxTouchPoints: 0,
    });
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false }))
    );

    const { webPushState } = await loadWebPush();
    await expect(webPushState()).resolves.toBe("unsupported");
  });

  it("trả 'denied' khi Notification.permission là denied", async () => {
    setupSupportedWeb({ permission: "denied" });

    const { webPushState } = await loadWebPush();
    await expect(webPushState()).resolves.toBe("denied");
  });

  it("trả 'on' khi đã granted và có subscription", async () => {
    setupSupportedWeb({
      permission: "granted",
      subscription: makeFakeSubscription(),
    });

    const { webPushState } = await loadWebPush();
    await expect(webPushState()).resolves.toBe("on");
  });

  it("trả 'off' khi đã granted nhưng chưa có subscription", async () => {
    setupSupportedWeb({
      permission: "granted",
      subscription: null,
    });

    const { webPushState } = await loadWebPush();
    await expect(webPushState()).resolves.toBe("off");
  });

  it("enableWebPush xin quyền trước khi register, subscribe đúng VAPID key 65 byte và gọi RPC", async () => {
    const order: string[] = [];
    const { serviceWorker, pushManager, NotificationMock } = setupSupportedWeb({
      permission: "default",
      requestPermissionResult: "granted",
      subscription: null,
      onRequestPermission: () => order.push("requestPermission"),
      onRegister: () => order.push("register"),
    });

    const { enableWebPush } = await loadWebPush();

    await expect(enableWebPush()).resolves.toBe("on");

    expect(order).toEqual(["requestPermission", "register"]);
    expect(NotificationMock.requestPermission).toHaveBeenCalledTimes(1);
    expect(serviceWorker.register).toHaveBeenCalledWith("/sw.js");
    expect(pushManager.subscribe).toHaveBeenCalledTimes(1);

    const subscribeArg = (
      pushManager.subscribe.mock.calls[0] as unknown[]
    )[0] as {
      userVisibleOnly: boolean;
      applicationServerKey: Uint8Array;
    };
    expect(subscribeArg.userVisibleOnly).toBe(true);
    expect(subscribeArg.applicationServerKey).toBeInstanceOf(Uint8Array);
    expect(subscribeArg.applicationServerKey.length).toBe(65);
    expect(subscribeArg.applicationServerKey[0]).toBe(4);

    expect(mockRpc).toHaveBeenCalledWith("register_web_push", {
      p_endpoint: FAKE_ENDPOINT,
      p_p256dh: FAKE_P256DH,
      p_auth: FAKE_AUTH,
    });
  });

  it("enableWebPush trả 'denied' và không register/subscribe/rpc khi bị từ chối", async () => {
    const { serviceWorker, pushManager } = setupSupportedWeb({
      permission: "default",
      requestPermissionResult: "denied",
    });

    const { enableWebPush } = await loadWebPush();
    await expect(enableWebPush()).resolves.toBe("denied");

    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("enableWebPush ném lỗi tiếng Việt khi RPC trả error", async () => {
    setupSupportedWeb({
      permission: "default",
      requestPermissionResult: "granted",
      subscription: null,
    });
    mockRpc.mockResolvedValue({ data: null, error: { message: "rpc failed" } });

    const { enableWebPush } = await loadWebPush();
    await expect(enableWebPush()).rejects.toThrow(
      "Không bật được thông báo. Kiểm tra mạng rồi thử lại."
    );
  });

  it("refreshWebPush khi permission 'default' không xin quyền và không gọi RPC", async () => {
    const { serviceWorker, pushManager, NotificationMock } = setupSupportedWeb({
      permission: "default",
      subscription: makeFakeSubscription(),
    });

    const { refreshWebPush } = await loadWebPush();
    await refreshWebPush();

    expect(NotificationMock.requestPermission).not.toHaveBeenCalled();
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("refreshWebPush khi granted và có subscription gọi RPC register_web_push", async () => {
    const { serviceWorker, pushManager, NotificationMock } = setupSupportedWeb({
      permission: "granted",
      subscription: makeFakeSubscription(),
    });

    const { refreshWebPush } = await loadWebPush();
    await refreshWebPush();

    expect(NotificationMock.requestPermission).not.toHaveBeenCalled();
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith("register_web_push", {
      p_endpoint: FAKE_ENDPOINT,
      p_p256dh: FAKE_P256DH,
      p_auth: FAKE_AUTH,
    });
  });

  it("refreshWebPush khi chưa có registration không register mới và không gọi RPC", async () => {
    const { serviceWorker } = setupSupportedWeb({
      permission: "granted",
      hasRegistration: false,
    });

    const { refreshWebPush } = await loadWebPush();
    await refreshWebPush();

    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("unregisterWebPush gọi RPC unregister_push_device với endpoint và không gọi unsubscribe", async () => {
    const sub = makeFakeSubscription();
    setupSupportedWeb({
      permission: "granted",
      subscription: sub,
    });

    const { unregisterWebPush } = await loadWebPush();
    await unregisterWebPush();

    expect(mockRpc).toHaveBeenCalledWith("unregister_push_device", {
      p_token: FAKE_ENDPOINT,
    });
    expect(sub.unsubscribe).not.toHaveBeenCalled();
  });

  it("unregisterWebPush khi không có subscription không gọi RPC", async () => {
    setupSupportedWeb({
      permission: "granted",
      subscription: null,
    });

    const { unregisterWebPush } = await loadWebPush();
    await unregisterWebPush();

    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("lỗi trong refreshWebPush và unregisterWebPush không ném ra ngoài", async () => {
    setupSupportedWeb({
      permission: "granted",
      subscription: makeFakeSubscription(),
    });
    mockRpc.mockRejectedValue(new Error("network error"));

    const { refreshWebPush, unregisterWebPush } = await loadWebPush();

    await expect(refreshWebPush()).resolves.toBeUndefined();
    await expect(unregisterWebPush()).resolves.toBeUndefined();
  });
});
