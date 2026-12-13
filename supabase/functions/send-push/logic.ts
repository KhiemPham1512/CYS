// Logic thuần của send-push (chạy được cả Deno lẫn Vitest): đọc yêu cầu, ký JWT Google, dựng tin FCM, chữ thông báo.
// Hạn dùng tính bằng bản chép logic của app (_shared, sinh bởi scripts/sync-function-shared.mjs) để khớp màn Hạn dùng.
import {
  expiryTabs,
  inUseExpiry,
  lotExpiry,
  lotExpiryUnit,
  type ExpiryItem,
} from "../_shared/stock/expiry.ts";
import { stockByItem, type Movement } from "../_shared/stock/ledger.ts";
import type { ShelfLifeUnit } from "../_shared/lib/database.types.ts";

export type Kind = "shift" | "expiry" | "update";
export type PushText = { title: string; body: string };
export type Device = {
  token: string;
  p256dh: string | null;
  auth: string | null;
};
export type PushRequest =
  | { kind: "shift"; messageId: string }
  | { kind: "expiry" }
  | { kind: "update"; versionName: string; notes: string };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRequest(json: unknown): PushRequest | null {
  if (typeof json !== "object" || json === null || Array.isArray(json))
    return null;
  const b = json as Record<string, unknown>;
  if (b.kind === "shift")
    return typeof b.message_id === "string" && UUID_RE.test(b.message_id)
      ? { kind: "shift", messageId: b.message_id }
      : null;
  if (b.kind === "expiry") return { kind: "expiry" };
  if (b.kind === "update") {
    const { versionName, notes = "" } = b;
    if (
      typeof versionName !== "string" ||
      versionName.length > 20 ||
      !/^[0-9][0-9.]*$/.test(versionName) ||
      typeof notes !== "string" ||
      notes.length > 500
    )
      return null;
    return { kind: "update", versionName, notes };
  }
  return null;
}

export type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

export function parseServiceAccount(
  raw: string | undefined
): ServiceAccount | null {
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw) as Record<string, unknown>;
    const ok = (v: unknown) => typeof v === "string" && v.length > 0;
    if (
      !ok(sa.project_id) ||
      !ok(sa.client_email) ||
      !ok(sa.private_key) ||
      !(sa.private_key as string).includes("PRIVATE KEY")
    )
      return null;
    return {
      project_id: sa.project_id as string,
      client_email: sa.client_email as string,
      private_key: sa.private_key as string,
    };
  } catch {
    return null;
  }
}

const b64url = (bytes: Uint8Array) => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64urlJson = (value: unknown) =>
  b64url(new TextEncoder().encode(JSON.stringify(value)));

// JWT cho OAuth của Google (service account), đổi lấy access token gửi FCM HTTP v1.
export async function signGoogleJwt(
  sa: ServiceAccount,
  nowSec: number
): Promise<string> {
  const unsigned = `${b64urlJson({ alg: "RS256", typ: "JWT" })}.${b64urlJson({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  })}`;
  // Khóa dán vào secret có thể còn "\n" dạng chữ thay vì xuống dòng thật.
  const body = sa.private_key
    .replace(/\\n/g, "\n")
    .replace(/-----[A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );
  return `${unsigned}.${b64url(new Uint8Array(sig))}`;
}

// Kênh Android trùng tên loại: người dùng tắt từng loại trong Cài đặt thông báo.
export function fcmMessage(token: string, kind: Kind, text: PushText) {
  return {
    message: {
      token,
      notification: { title: text.title, body: text.body },
      android: { priority: "HIGH", notification: { channel_id: kind } },
      data: { kind },
    },
  };
}

// Token máy đã gỡ app/đăng ký lại: xóa khỏi push_devices.
export function isDeadToken(status: number, body: unknown): boolean {
  if (status === 404) return true;
  const details = (body as { error?: { details?: unknown } } | null)?.error
    ?.details;
  return (
    Array.isArray(details) &&
    details.some(
      (d) => (d as { errorCode?: unknown } | null)?.errorCode === "UNREGISTERED"
    )
  );
}

const clip = (text: string, max: number) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

export function shiftText(
  senderName: string | null,
  body: string,
  hasImage: boolean
): PushText {
  const name = senderName?.trim().slice(0, 40);
  const text = clip(body, 120);
  return {
    title: name ? `Bàn giao ca · ${name}` : "Bàn giao ca",
    body: hasImage ? (text ? `[Ảnh] ${text}` : "Đã gửi một ảnh") : text,
  };
}

export type DigestItem = ExpiryItem & { id: string; is_hidden: boolean };

// Số món Hết hạn / Gần hết, dựng dòng y như màn Hạn dùng (src/stock/ExpiryScreen.tsx); món có ở cả hai tính là Hết hạn.
export function expiryDigest(
  items: DigestItem[],
  movements: Movement[],
  inUse: { item_id: string; opened_on: string }[],
  today: string
): { expired: number; soon: number } {
  type Row = { itemId: string; until: string | null; unit: ShelfLifeUnit };
  const byId = new Map(items.map((i) => [i.id, i]));
  const lots = stockByItem(movements);
  const lotRows: Row[] = [];
  for (const item of items) {
    if (item.is_hidden) continue;
    for (const lot of lots.get(item.id) ?? []) {
      const until = lotExpiry(lot, item);
      if (!until || !(lot.mfgDate ?? lot.enteredOn)) continue;
      lotRows.push({ itemId: item.id, until, unit: lotExpiryUnit(lot, item) });
    }
  }
  const openRows: Row[] = inUse.flatMap((u) => {
    const item = byId.get(u.item_id);
    return item
      ? [
          {
            itemId: item.id,
            until: inUseExpiry(u.opened_on, item),
            unit: item.shelf_life_after_open_unit,
          },
        ]
      : [];
  });
  const tabs = expiryTabs(lotRows, openRows, today);
  const expired = new Set(tabs.expired.map((r) => r.itemId));
  const soon = new Set(
    tabs.soon.map((r) => r.itemId).filter((id) => !expired.has(id))
  );
  return { expired: expired.size, soon: soon.size };
}

export function expiryText(d: {
  expired: number;
  soon: number;
}): PushText | null {
  const parts = [
    d.expired > 0 ? `${d.expired} món đã hết hạn` : null,
    d.soon > 0 ? `${d.soon} món gần hết` : null,
  ].filter((p): p is string => p !== null);
  return parts.length ? { title: "Hạn dùng", body: parts.join(" · ") } : null;
}

export function updateText(versionName: string, notes: string): PushText {
  return {
    title: `Có bản mới ${versionName}`,
    body: clip(notes, 120) || "Mở app để tải bản mới.",
  };
}

const WEB_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "web.push.apple.com",
  "updates.push.services.mozilla.com",
]);
const WNS_HOST_RE = /^[a-z0-9-]+\.notify\.windows\.com$/;

export function isWebPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.username === "" &&
      u.password === "" &&
      u.port === "" &&
      (WEB_PUSH_HOSTS.has(u.hostname) || WNS_HOST_RE.test(u.hostname))
    );
  } catch {
    return false;
  }
}

export function webPushPayload(kind: Kind, text: PushText): string {
  return JSON.stringify({ kind, title: text.title, body: text.body });
}

// Tin Hạn dùng dùng chung topic để tin mới thay tin cũ nếu chưa tới máy.
export function webPushOptions(kind: Kind): {
  ttl: number;
  urgency: "high" | "normal";
  topic?: string;
} {
  if (kind === "shift") return { ttl: 86400, urgency: "high" };
  if (kind === "expiry")
    return { ttl: 43200, urgency: "normal", topic: "expiry" };
  return { ttl: 86400, urgency: "normal" };
}

export function isGoneStatus(status: number): boolean {
  return status === 404 || status === 410;
}

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0;

function isEcP256Jwk(v: unknown, needPrivate: boolean): v is JsonWebKey {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const k = v as Record<string, unknown>;
  return (
    k.kty === "EC" &&
    k.crv === "P-256" &&
    isNonEmptyString(k.x) &&
    isNonEmptyString(k.y) &&
    (!needPrivate || isNonEmptyString(k.d))
  );
}

export function parseVapidKeys(
  raw: string | undefined
): { publicKey: JsonWebKey; privateKey: JsonWebKey } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      return null;
    const { publicKey, privateKey } = parsed as Record<string, unknown>;
    if (!isEcP256Jwk(publicKey, false) || !isEcP256Jwk(privateKey, true))
      return null;
    return { publicKey, privateKey };
  } catch {
    return null;
  }
}
