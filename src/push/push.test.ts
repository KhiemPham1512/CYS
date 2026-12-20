import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockPlatform = vi.hoisted(() => ({ OS: "android" }));

const mockNotifications = vi.hoisted(() => ({
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(async () => null),
  deleteNotificationChannelAsync: vi.fn(async () => null),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getDevicePushTokenAsync: vi.fn(),
  addPushTokenListener: vi.fn(),
  getLastNotificationResponse: vi.fn(),
  clearLastNotificationResponse: vi.fn(),
  addNotificationResponseReceivedListener: vi.fn(),
}));

const mockRpc = vi.hoisted(() => vi.fn());

const mockWebPush = vi.hoisted(() => ({
  refreshWebPush: vi.fn(async () => {}),
  unregisterWebPush: vi.fn(async () => {}),
}));

vi.mock("react-native", () => ({ Platform: mockPlatform }));
vi.mock("expo-notifications", () => mockNotifications);
vi.mock("../lib/supabase", () => ({ supabase: { rpc: mockRpc } }));
vi.mock("./webPush", () => mockWebPush);

// Nạp lại module cho mỗi test để cô lập trạng thái cục bộ (handler đã gắn, token đã nhớ).
async function loadPush() {
  vi.resetModules();
  return await import("./push");
}

describe("push (Android FCM)", () => {
  beforeEach(() => {
    mockPlatform.OS = "android";
    vi.clearAllMocks();
    mockNotifications.setNotificationChannelAsync.mockResolvedValue(null);
    mockNotifications.deleteNotificationChannelAsync.mockResolvedValue(null);
    mockNotifications.getPermissionsAsync.mockResolvedValue({
      status: "granted",
      canAskAgain: true,
    });
    mockNotifications.requestPermissionsAsync.mockResolvedValue({
      status: "granted",
      canAskAgain: true,
    });
    mockNotifications.getDevicePushTokenAsync.mockResolvedValue({
      type: "fcm",
      data: "fcm-token-1",
    });
    mockNotifications.addPushTokenListener.mockReturnValue({
      remove: vi.fn(),
    });
    mockNotifications.getLastNotificationResponse.mockReturnValue(null);
    mockNotifications.clearLastNotificationResponse.mockReturnValue(undefined);
    mockNotifications.addNotificationResponseReceivedListener.mockReturnValue({
      remove: vi.fn(),
    });
    mockRpc.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("đã cấp quyền: tạo kênh, cấu hình handler một lần và gọi RPC đăng ký token", async () => {
    const { registerPush } = await loadPush();

    await registerPush();
    await registerPush();

    expect(mockNotifications.setNotificationHandler).toHaveBeenCalledTimes(1);
    const handler = mockNotifications.setNotificationHandler.mock.calls[0]?.[0];
    await expect(handler.handleNotification()).resolves.toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });

    expect(mockNotifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      "shift",
      expect.objectContaining({
        name: "Bàn giao ca",
        importance: mockNotifications.AndroidImportance.HIGH,
      })
    );
    expect(mockNotifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      "expiry",
      expect.objectContaining({
        name: "Hạn dùng",
        importance: mockNotifications.AndroidImportance.DEFAULT,
      })
    );
    expect(mockNotifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      "use",
      expect.objectContaining({
        name: "Ghi dùng",
        importance: mockNotifications.AndroidImportance.DEFAULT,
      })
    );
    expect(
      mockNotifications.setNotificationChannelAsync
    ).not.toHaveBeenCalledWith("update", expect.anything());
    expect(
      mockNotifications.deleteNotificationChannelAsync
    ).toHaveBeenCalledWith("update");

    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith("register_push_device", {
      p_token: "fcm-token-1",
    });
  });

  it("bị từ chối và không hỏi lại được: không gọi RPC", async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({
      status: "denied",
      canAskAgain: false,
    });

    const { registerPush } = await loadPush();
    await registerPush();

    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("bị từ chối nhưng còn hỏi lại được: xin quyền rồi được cấp thì gọi RPC", async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({
      status: "denied",
      canAskAgain: true,
    });
    mockNotifications.requestPermissionsAsync.mockResolvedValue({
      status: "granted",
    });
    mockNotifications.getDevicePushTokenAsync.mockResolvedValue({
      data: "fcm-token-2",
    });

    const { registerPush } = await loadPush();
    await registerPush();

    expect(mockNotifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith("register_push_device", {
      p_token: "fcm-token-2",
    });
  });

  it("xin quyền lại nhưng vẫn bị từ chối: không gọi RPC", async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({
      status: "denied",
      canAskAgain: true,
    });
    mockNotifications.requestPermissionsAsync.mockResolvedValue({
      status: "denied",
    });

    const { registerPush } = await loadPush();
    await registerPush();

    expect(mockNotifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("ngoài Android (iOS/web): mọi hàm đều bỏ qua, không gọi expo-notifications hay RPC", async () => {
    mockPlatform.OS = "ios";
    const { registerPush, watchPushToken, unregisterPush } = await loadPush();

    await registerPush();
    const cleanup = watchPushToken();
    cleanup();
    await unregisterPush();

    expect(mockNotifications.setNotificationHandler).not.toHaveBeenCalled();
    expect(
      mockNotifications.setNotificationChannelAsync
    ).not.toHaveBeenCalled();
    expect(mockNotifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockNotifications.addPushTokenListener).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("lỗi khi gọi RPC không ném ra ngoài", async () => {
    mockRpc.mockRejectedValue(new Error("network error"));

    const { registerPush, unregisterPush } = await loadPush();

    await expect(registerPush()).resolves.toBeUndefined();
    await expect(unregisterPush()).resolves.toBeUndefined();
  });

  it("unregisterPush dùng token đã ghi nhớ mà không lấy lại token, và quên sau khi hủy", async () => {
    mockNotifications.getDevicePushTokenAsync.mockResolvedValue({
      data: "fcm-remembered",
    });

    const { registerPush, unregisterPush } = await loadPush();
    await registerPush();

    mockNotifications.getDevicePushTokenAsync.mockClear();
    mockRpc.mockClear();

    await unregisterPush();

    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith("unregister_push_device", {
      p_token: "fcm-remembered",
    });

    // Sau khi quên, lần hủy tiếp theo mới thử lấy token từ thiết bị.
    mockNotifications.getDevicePushTokenAsync.mockResolvedValue({
      data: null,
    });
    mockRpc.mockClear();
    await unregisterPush();
    expect(mockNotifications.getDevicePushTokenAsync).toHaveBeenCalledTimes(1);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("unregisterPush tự thoát trong vòng 3 giây khi RPC không bao giờ trả lời", async () => {
    mockNotifications.getDevicePushTokenAsync.mockResolvedValue({
      data: "fcm-hang",
    });
    const { registerPush, unregisterPush } = await loadPush();
    await registerPush();

    vi.useFakeTimers();
    mockRpc.mockImplementation(() => new Promise(() => {}));

    let settled = false;
    const pending = unregisterPush().then(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(3000);
    await pending;

    expect(settled).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith("unregister_push_device", {
      p_token: "fcm-hang",
    });
  });

  it("watchPushToken đăng ký token chuỗi mới và cleanup gỡ listener", async () => {
    let listener: ((token: { data: unknown }) => void) | undefined;
    const remove = vi.fn();
    mockNotifications.addPushTokenListener.mockImplementation((cb) => {
      listener = cb;
      return { remove };
    });

    const { watchPushToken, unregisterPush } = await loadPush();
    const cleanup = watchPushToken();

    expect(mockNotifications.addPushTokenListener).toHaveBeenCalledTimes(1);
    expect(listener).toBeTypeOf("function");

    listener?.({ data: 123 });
    await Promise.resolve();
    expect(mockRpc).not.toHaveBeenCalled();

    listener?.({ data: "fcm-rotated" });
    await vi.waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith("register_push_device", {
        p_token: "fcm-rotated",
      });
    });

    mockNotifications.getDevicePushTokenAsync.mockClear();
    await unregisterPush();
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith("unregister_push_device", {
      p_token: "fcm-rotated",
    });

    cleanup();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("registerPush bỏ qua lỗi khi xóa kênh update cũ", async () => {
    mockNotifications.deleteNotificationChannelAsync.mockRejectedValue(
      new Error("channel error")
    );

    const { registerPush } = await loadPush();
    await expect(registerPush()).resolves.toBeUndefined();

    expect(mockRpc).toHaveBeenCalledWith("register_push_device", {
      p_token: "fcm-token-1",
    });
  });

  it("onPushOpen trên Android xử lý last response loại expiry rồi xóa, bỏ qua loại khác", async () => {
    mockNotifications.getLastNotificationResponse.mockReturnValue({
      notification: {
        request: {
          content: { data: { kind: "expiry" } },
          trigger: null,
        },
      },
    });

    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);

    expect(mockNotifications.getLastNotificationResponse).toHaveBeenCalledTimes(
      1
    );
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith("expiry");
    expect(
      mockNotifications.clearLastNotificationResponse
    ).toHaveBeenCalledTimes(1);
    off();

    vi.clearAllMocks();
    mockNotifications.getLastNotificationResponse.mockReturnValue({
      notification: {
        request: {
          content: { data: { kind: "shift" } },
          trigger: null,
        },
      },
    });

    const offOther = onPushOpen(cb);
    expect(cb).not.toHaveBeenCalled();
    expect(
      mockNotifications.clearLastNotificationResponse
    ).not.toHaveBeenCalled();
    offOther();
  });

  it("onPushOpen trên Android lắng nghe cả content.data và trigger.remoteMessage.data, gỡ khi unsubscribe", async () => {
    let listener: ((response: unknown) => void) | undefined;
    const remove = vi.fn();
    mockNotifications.addNotificationResponseReceivedListener.mockImplementation(
      (cb) => {
        listener = cb;
        return { remove };
      }
    );

    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);

    expect(
      mockNotifications.addNotificationResponseReceivedListener
    ).toHaveBeenCalledTimes(1);
    expect(listener).toBeTypeOf("function");

    listener?.({
      notification: {
        request: {
          content: { data: { kind: "use" } },
          trigger: null,
        },
      },
    });
    expect(cb).not.toHaveBeenCalled();
    expect(
      mockNotifications.clearLastNotificationResponse
    ).not.toHaveBeenCalled();

    listener?.({
      notification: {
        request: {
          content: { data: { kind: "expiry" } },
          trigger: null,
        },
      },
    });
    expect(cb).toHaveBeenNthCalledWith(1, "expiry");
    expect(
      mockNotifications.clearLastNotificationResponse
    ).toHaveBeenCalledTimes(1);

    listener?.({
      notification: {
        request: {
          content: { data: {} },
          trigger: { remoteMessage: { data: { kind: "expiry" } } },
        },
      },
    });
    expect(cb).toHaveBeenNthCalledWith(2, "expiry");
    expect(
      mockNotifications.clearLastNotificationResponse
    ).toHaveBeenCalledTimes(2);

    off();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("onPushOpen: bấm thông báo Hạn dùng rồi màn chính dựng lại ngay (app chạy ngầm lâu) vẫn mở Hạn dùng một lần", async () => {
    let listener: ((response: unknown) => void) | undefined;
    mockNotifications.addNotificationResponseReceivedListener.mockImplementation(
      (cb) => {
        listener = cb;
        return { remove: vi.fn() };
      }
    );
    mockNotifications.getLastNotificationResponse.mockReturnValue(null);
    const { onPushOpen } = await loadPush();

    const off = onPushOpen(vi.fn());
    listener?.({
      notification: {
        request: { content: { data: { kind: "expiry" } }, trigger: null },
      },
    });
    off(); // màn chính cũ gỡ ra, đã xóa last response

    const fresh = vi.fn();
    onPushOpen(fresh);
    expect(fresh).toHaveBeenCalledWith("expiry");

    const later = vi.fn();
    onPushOpen(later); // dựng lại lần nữa: không mở lại
    expect(later).not.toHaveBeenCalled();
  });

  it("onPushOpen trên nền tảng khác (iOS) là no-op", async () => {
    mockPlatform.OS = "ios";
    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);
    off();

    expect(cb).not.toHaveBeenCalled();
    expect(
      mockNotifications.getLastNotificationResponse
    ).not.toHaveBeenCalled();
    expect(
      mockNotifications.addNotificationResponseReceivedListener
    ).not.toHaveBeenCalled();
    expect(
      mockNotifications.clearLastNotificationResponse
    ).not.toHaveBeenCalled();
  });
});

describe("push (Web)", () => {
  beforeEach(() => {
    mockPlatform.OS = "web";
    vi.clearAllMocks();
    mockWebPush.refreshWebPush.mockResolvedValue(undefined);
    mockWebPush.unregisterWebPush.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("registerPush trên web gọi refreshWebPush và không gọi expo-notifications", async () => {
    const { registerPush } = await loadPush();

    await registerPush();

    expect(mockWebPush.refreshWebPush).toHaveBeenCalledTimes(1);
    expect(mockNotifications.setNotificationHandler).not.toHaveBeenCalled();
    expect(
      mockNotifications.setNotificationChannelAsync
    ).not.toHaveBeenCalled();
    expect(mockNotifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(mockNotifications.addPushTokenListener).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("unregisterPush trên web gọi unregisterWebPush", async () => {
    const { unregisterPush } = await loadPush();

    await unregisterPush();

    expect(mockWebPush.unregisterWebPush).toHaveBeenCalledTimes(1);
    expect(mockNotifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
  });

  it("unregisterPush trên web vẫn thoát trong vòng 3 giây khi unregisterWebPush treo", async () => {
    const { unregisterPush } = await loadPush();

    vi.useFakeTimers();
    mockWebPush.unregisterWebPush.mockImplementation(
      () => new Promise(() => {})
    );

    let settled = false;
    const pending = unregisterPush().then(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(3000);
    await pending;

    expect(settled).toBe(true);
    expect(mockWebPush.unregisterWebPush).toHaveBeenCalledTimes(1);
  });

  it("onPushOpen trên web xử lý query ?open=expiry và xóa query khỏi URL", async () => {
    const replaceState = vi.fn();
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    vi.stubGlobal("location", { search: "?open=expiry", pathname: "/kho" });
    vi.stubGlobal("history", { replaceState });
    vi.stubGlobal("navigator", {
      serviceWorker: { addEventListener, removeEventListener },
    });

    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);

    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith("expiry");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/kho");
    off();
  });

  it("onPushOpen trên web bỏ qua query khác và xử lý message từ service worker, gỡ khi unsubscribe", async () => {
    const replaceState = vi.fn();
    let swListener: ((event: { data?: unknown }) => void) | undefined;
    const addEventListener = vi.fn(
      (type: string, fn: (event: { data?: unknown }) => void) => {
        if (type === "message") swListener = fn;
      }
    );
    const removeEventListener = vi.fn();
    vi.stubGlobal("location", { search: "?open=shift", pathname: "/" });
    vi.stubGlobal("history", { replaceState });
    vi.stubGlobal("navigator", {
      serviceWorker: { addEventListener, removeEventListener },
    });

    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);

    expect(cb).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(addEventListener).toHaveBeenCalledWith(
      "message",
      expect.any(Function)
    );

    swListener?.({ data: { type: "open", kind: "shift" } });
    swListener?.({ data: { type: "other", kind: "expiry" } });
    expect(cb).not.toHaveBeenCalled();

    swListener?.({ data: { type: "open", kind: "expiry" } });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith("expiry");

    off();
    expect(removeEventListener).toHaveBeenCalledWith("message", swListener);
  });

  it("onPushOpen trên web không lỗi khi thiếu navigator.serviceWorker", async () => {
    vi.stubGlobal("location", { search: "", pathname: "/" });
    vi.stubGlobal("history", { replaceState: vi.fn() });
    vi.stubGlobal("navigator", {});

    const { onPushOpen } = await loadPush();
    expect(onPushOpen).toBeTypeOf("function");

    const cb = vi.fn();
    const off = onPushOpen(cb);
    off();

    expect(cb).not.toHaveBeenCalled();
  });
});
