// Service worker nhận Web Push cho ứng dụng quản lý kho CYS.
// Không cache và không xử lý fetch để tránh giữ bản web cũ.

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const rawTitle =
    payload && typeof payload.title === "string" ? payload.title.trim() : "";
  const title = rawTitle || "CYS";
  const body = payload && typeof payload.body === "string" ? payload.body : "";
  const rawKind = payload && payload.kind;
  const kind =
    rawKind === "shift" || rawKind === "expiry" || rawKind === "update"
      ? rawKind
      : undefined;

  // Luôn hiển thị thông báo để Safari không thu hồi quyền push.
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: kind === "expiry" ? "expiry" : undefined,
      data: { kind },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          try {
            if (new URL(client.url).origin === self.location.origin) {
              return client.focus();
            }
          } catch {
            // Bỏ qua URL không hợp lệ.
          }
        }
        return self.clients.openWindow("/");
      })
  );
});
