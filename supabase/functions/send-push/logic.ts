// Logic thuần của send-push (chạy được cả Deno lẫn Vitest): đọc yêu cầu, ký JWT Google, dựng tin FCM, chữ thông báo.
// Hạn dùng tính bằng bản chép logic của app (_shared, sinh bởi scripts/sync-function-shared.mjs) để khớp màn Hạn dùng.
import {
  daysLeft,
  inUseExpiry,
  lotExpiry,
  type ExpiryItem,
} from "../_shared/stock/expiry.ts";
import { stockByItem, type Movement } from "../_shared/stock/ledger.ts";
import { formatItemQty } from "../_shared/stock/qty.ts";

export type Kind = "shift" | "expiry" | "use";
export type PushText = { title: string; body: string };
export type Device = {
  token: string;
  p256dh: string | null;
  auth: string | null;
};
export type PushRequest =
  | { kind: "shift"; messageId: string }
  | { kind: "expiry"; branchIds: string[] }
  | { kind: "use"; branchId: string; userId: string };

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
  if (b.kind === "expiry") {
    if (
      !Array.isArray(b.branch_ids) ||
      b.branch_ids.length === 0 ||
      b.branch_ids.length > 200 ||
      !b.branch_ids.every(
        (id): id is string => typeof id === "string" && UUID_RE.test(id)
      )
    )
      return null;
    return { kind: "expiry", branchIds: [...new Set(b.branch_ids)] };
  }
  if (b.kind === "use") {
    return typeof b.branch_id === "string" &&
      UUID_RE.test(b.branch_id) &&
      typeof b.user_id === "string" &&
      UUID_RE.test(b.user_id)
      ? { kind: "use", branchId: b.branch_id, userId: b.user_id }
      : null;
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
// Hạn dùng có tag như web (sw.js): tin hôm nay thay tin hôm qua thay vì chồng lên.
export function fcmMessage(token: string, kind: Kind, text: PushText) {
  return {
    message: {
      token,
      notification: { title: text.title, body: text.body },
      android: {
        priority: "HIGH",
        notification:
          kind === "expiry"
            ? { channel_id: kind, tag: kind }
            : { channel_id: kind },
      },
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
export type DueItem = DigestItem & { name: string };

// Các món còn 0..2 ngày (Lô và Đang dùng), dựng dòng như màn Hạn dùng (src/stock/ExpiryScreen.tsx).
export function expiryDue(
  items: DueItem[],
  movements: Movement[],
  inUse: { item_id: string; opened_on: string }[],
  today: string
): { name: string; days: number }[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const lots = stockByItem(movements);
  const minDays = new Map<string, { name: string; days: number }>();

  const record = (item: DueItem, until: string | null) => {
    if (!until) return;
    const days = daysLeft(until, today);
    if (days < 0 || days > 2) return;
    const prev = minDays.get(item.id);
    if (!prev || days < prev.days)
      minDays.set(item.id, { name: item.name, days });
  };

  for (const item of items) {
    if (item.is_hidden) continue;
    for (const lot of lots.get(item.id) ?? []) {
      const until = lotExpiry(lot, item);
      if (!until || !(lot.mfgDate ?? lot.enteredOn)) continue;
      record(item, until);
    }
  }
  for (const u of inUse) {
    const item = byId.get(u.item_id);
    if (!item) continue;
    record(item, inUseExpiry(u.opened_on, item));
  }

  return [...minDays.values()].sort(
    (a, b) => a.days - b.days || a.name.localeCompare(b.name, "vi")
  );
}

export function expiryDueText(
  list: { name: string; days: number }[]
): PushText | null {
  if (list.length === 0) return null;
  const shown = list.slice(0, 8).map((entry) => {
    const name = entry.name.trim().slice(0, 40);
    const label = entry.days === 0 ? "hôm nay" : `${entry.days} ngày`;
    return `${name} (${label})`;
  });
  const rest = list.length - 8;
  const body =
    rest > 0 ? `${shown.join(", ")} và ${rest} món khác` : shown.join(", ");
  return { title: "Hạn dùng · sắp hết", body };
}

export function useLines(
  uses: { id: string; item_id: string; qty: number }[],
  voidedIds: Set<string>,
  items: Map<
    string,
    {
      name: string;
      case_size: number | null;
      unit: string;
      record_by_percent: boolean;
    }
  >
): { name: string; qty: string }[] {
  const totals = new Map<string, number>();
  for (const u of uses) {
    if (voidedIds.has(u.id) || !items.has(u.item_id)) continue;
    totals.set(u.item_id, (totals.get(u.item_id) ?? 0) + u.qty);
  }
  const lines: { name: string; qty: string }[] = [];
  for (const [itemId, sum] of totals) {
    if (sum <= 0) continue;
    const item = items.get(itemId)!;
    lines.push({ name: item.name, qty: formatItemQty(item, sum) });
  }
  return lines;
}

export function useText(
  senderName: string | null,
  shift: number,
  lines: { name: string; qty: string }[]
): PushText | null {
  if (lines.length === 0) return null;
  const name = senderName?.trim().slice(0, 40);
  const title = name ? `Ca ${shift} · ${name} dùng` : `Ca ${shift} · Ghi dùng`;
  const body = clip(lines.map((l) => `${l.qty} ${l.name}`).join(", "), 160);
  return { title, body };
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
  return { ttl: 3600, urgency: "normal" };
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
