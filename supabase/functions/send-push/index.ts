// Edge Function: gửi thông báo đẩy qua FCM HTTP v1 (Android) và Web Push (trình duyệt).
// Gọi từ DB (trigger tin Bàn giao ca, pg_cron Hạn dùng 7h sáng) kèm khóa Vault push_secret, hoặc từ
// scripts/publish-apk.mjs bằng JWT Quản trị cấp cao (bản mới). Deploy verify_jwt = false vì tự kiểm quyền.
// Secret FCM_SERVICE_ACCOUNT là service account Firebase; WEB_PUSH_VAPID_KEYS là JSON cặp JWK { publicKey, privateKey }.
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  ApplicationServer,
  importVapidKeys,
  PushMessageError,
} from "jsr:@negrel/webpush@0.5.0";
import { localDate, type Movement } from "../_shared/stock/ledger.ts";
import {
  expiryDigest,
  expiryText,
  fcmMessage,
  isDeadToken,
  isGoneStatus,
  isWebPushEndpoint,
  parseRequest,
  parseServiceAccount,
  parseVapidKeys,
  shiftText,
  signGoogleJwt,
  updateText,
  webPushOptions,
  webPushPayload,
  type Device,
  type DigestItem,
  type Kind,
  type PushText,
} from "./logic.ts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const fail = (status: number, error: string) => json(status, { error });

const url = Deno.env.get("SUPABASE_URL")!;
const publishableKey = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!)[
  "default"
];
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const MOVEMENT_COLUMNS =
  "seq, item_id, kind, qty, qty_text, mfg_date, expected_qty, batch_id, created_at, entered_on, from_mfg_date, id, voids_id, created_by, note";
const ITEM_COLUMNS =
  "id, is_hidden, shelf_life, shelf_life_unit, shelf_life_from_receipt_days, shelf_life_after_open, shelf_life_after_open_unit";

function must<T>(res: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

async function devicesOf(userIds: string[]): Promise<Device[]> {
  if (userIds.length === 0) return [];
  return must(
    await admin
      .from("push_devices")
      .select("token, p256dh, auth")
      .in("user_id", userIds)
  ) as Device[];
}

type Batch = { kind: Kind; text: PushText; devices: Device[] };

// Bản mới: mọi máy Android (web tự cập nhật), trừ tài khoản đang bị khóa (Quản trị cấp cao không thuộc quán nào vẫn nhận).
async function updateDevices(): Promise<Device[]> {
  const [devices, locked] = await Promise.all([
    admin
      .from("push_devices")
      .select("token, p256dh, auth, user_id")
      .is("p256dh", null),
    admin.from("members").select("user_id").eq("is_locked", true),
  ]);
  const lockedIds = new Set(
    (must(locked) as { user_id: string }[]).map((m) => m.user_id)
  );
  return (must(devices) as (Device & { user_id: string })[])
    .filter((d) => !lockedIds.has(d.user_id))
    .map(({ token, p256dh, auth }) => ({ token, p256dh, auth }));
}

async function shiftBatch(messageId: string): Promise<Batch[]> {
  const msg = must(
    await admin
      .from("shift_messages")
      .select("branch_id, body, image_path, created_by, created_at")
      .eq("id", messageId)
      .maybeSingle()
  ) as {
    branch_id: string;
    body: string;
    image_path: string | null;
    created_by: string;
    created_at: string;
  } | null;
  // Tin đã xóa hoặc gọi lại tin cũ: không báo.
  if (!msg || Date.now() - Date.parse(msg.created_at) > 10 * 60_000) return [];
  const profile = must(
    await admin
      .from("profiles")
      .select("display_name")
      .eq("user_id", msg.created_by)
      .maybeSingle()
  ) as { display_name: string | null } | null;
  const members = must(
    await admin
      .from("members")
      .select("user_id")
      .eq("branch_id", msg.branch_id)
      .eq("is_locked", false)
      .neq("user_id", msg.created_by)
  ) as { user_id: string }[];
  return [
    {
      kind: "shift",
      text: shiftText(
        profile?.display_name ?? null,
        msg.body,
        msg.image_path !== null
      ),
      devices: await devicesOf(members.map((m) => m.user_id)),
    },
  ];
}

async function loadMovements(branchId: string): Promise<Movement[]> {
  const all: Movement[] = [];
  for (let last = 0; ;) {
    const page = must(
      await admin
        .from("stock_movements")
        .select(MOVEMENT_COLUMNS)
        .eq("branch_id", branchId)
        .gt("seq", last)
        .order("seq", { ascending: true })
        .limit(1000)
    ) as Movement[];
    all.push(...page);
    if (page.length < 1000) return all;
    last = page[page.length - 1].seq;
  }
}

// shortcut: tải cả sổ mọi quán mỗi sáng, ổn với vài quán; nhiều quán thì tính hạn bằng SQL hoặc chia lô.
async function expiryBatches(): Promise<Batch[]> {
  const members = must(
    await admin
      .from("members")
      .select("branch_id, user_id")
      .eq("is_locked", false)
  ) as { branch_id: string; user_id: string }[];
  const byBranch = new Map<string, string[]>();
  for (const m of members)
    byBranch.set(m.branch_id, [
      ...(byBranch.get(m.branch_id) ?? []),
      m.user_id,
    ]);
  const today = localDate(new Date().toISOString());
  const batches: Batch[] = [];
  for (const [branchId, userIds] of byBranch) {
    const devices = await devicesOf(userIds);
    if (devices.length === 0) continue;
    const [items, inUse, movements] = await Promise.all([
      admin.from("items").select(ITEM_COLUMNS).eq("branch_id", branchId),
      admin
        .from("in_use")
        .select("item_id, opened_on")
        .eq("branch_id", branchId)
        .is("ended_at", null),
      loadMovements(branchId),
    ]);
    const text = expiryText(
      expiryDigest(
        must(items) as DigestItem[],
        movements,
        must(inUse) as { item_id: string; opened_on: string }[],
        today
      )
    );
    if (text) batches.push({ kind: "expiry", text, devices });
  }
  return batches;
}

async function accessToken(
  sa: NonNullable<ReturnType<typeof parseServiceAccount>>
): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: await signGoogleJwt(sa, Math.floor(Date.now() / 1000)),
    }),
  });
  if (!res.ok) throw new Error(`Google OAuth ${res.status}`);
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) throw new Error("Google OAuth không trả access_token");
  return access_token;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "Chỉ nhận POST");
  // Đếm sau khi đọc: Content-Length bỏ qua được bằng body chunked.
  const raw = await req.text().catch(() => "");
  if (raw.length > 10_000) return fail(413, "Yêu cầu quá lớn");
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // body hỏng: parseRequest trả null
  }
  const body = parseRequest(parsed);
  if (!body) return fail(400, "Yêu cầu không hợp lệ");

  try {
    if (body.kind === "update") {
      const authorization = req.headers.get("Authorization");
      if (!authorization) return fail(401, "Chưa đăng nhập");
      const userClient = createClient(url, publishableKey, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false },
      });
      const { data: owner } = await userClient.rpc("is_owner");
      if (owner !== true) return fail(403, "Không có quyền");
    } else {
      const secret = req.headers.get("x-push-secret");
      const ok = secret
        ? must(await admin.rpc("push_secret_ok", { p_secret: secret }))
        : false;
      if (ok !== true) return fail(401, "Không có quyền");
    }

    const sa = parseServiceAccount(Deno.env.get("FCM_SERVICE_ACCOUNT"));
    const vapid = parseVapidKeys(Deno.env.get("WEB_PUSH_VAPID_KEYS"));
    if (!sa && !vapid) {
      console.error("push not configured");
      return fail(503, "Chưa cấu hình thông báo.");
    }

    const batches: Batch[] =
      body.kind === "shift"
        ? await shiftBatch(body.messageId)
        : body.kind === "expiry"
          ? await expiryBatches()
          : [
              {
                kind: "update",
                text: updateText(body.versionName, body.notes),
                devices: await updateDevices(),
              },
            ];

    const jobs = batches.flatMap((b) =>
      b.devices.map((device) => ({ kind: b.kind, text: b.text, device }))
    );
    if (jobs.length === 0) return json(200, { sent: 0, failed: 0, removed: 0 });

    const fcmJobs = jobs.filter((j) => j.device.p256dh === null);
    const webJobs = jobs.filter(
      (j) =>
        j.device.p256dh !== null &&
        j.device.auth !== null &&
        isWebPushEndpoint(j.device.token)
    );

    let sent = 0;
    let failed = 0;
    const dead: string[] = [];

    if (fcmJobs.length > 0) {
      if (!sa) {
        console.error("FCM_SERVICE_ACCOUNT missing");
        failed += fcmJobs.length;
      } else {
        const bearer = await accessToken(sa);
        const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
        for (let i = 0; i < fcmJobs.length; i += 10) {
          await Promise.all(
            fcmJobs.slice(i, i + 10).map(async (j) => {
              try {
                const res = await fetch(endpoint, {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${bearer}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify(
                    fcmMessage(j.device.token, j.kind, j.text)
                  ),
                });
                if (res.ok) {
                  sent++;
                  await res.body?.cancel();
                  return;
                }
                failed++;
                if (isDeadToken(res.status, await res.json().catch(() => null)))
                  dead.push(j.device.token);
                else console.error(`FCM ${res.status}`);
              } catch {
                failed++;
              }
            })
          );
        }
      }
    }

    if (webJobs.length > 0) {
      if (!vapid) {
        console.error("WEB_PUSH_VAPID_KEYS missing");
        failed += webJobs.length;
      } else {
        const server = await ApplicationServer.new({
          contactInformation: url, // VAPID chỉ cần một URL https liên hệ được
          vapidKeys: await importVapidKeys(vapid),
        });
        for (let i = 0; i < webJobs.length; i += 10) {
          await Promise.all(
            webJobs.slice(i, i + 10).map(async (j) => {
              try {
                const sub = server.subscribe({
                  endpoint: j.device.token,
                  keys: { p256dh: j.device.p256dh!, auth: j.device.auth! },
                });
                await sub.pushTextMessage(
                  webPushPayload(j.kind, j.text),
                  webPushOptions(j.kind)
                );
                sent++;
              } catch (e) {
                failed++;
                if (
                  e instanceof PushMessageError &&
                  isGoneStatus(e.response.status)
                )
                  dead.push(j.device.token);
                else if (e instanceof PushMessageError)
                  console.error(`WebPush ${e.response.status}`);
                else console.error("WebPush error");
              }
            })
          );
        }
      }
    }

    if (dead.length > 0)
      must(await admin.from("push_devices").delete().in("token", dead));
    return json(200, { sent, failed, removed: dead.length });
  } catch (e) {
    console.error(e instanceof Error ? e.message : "send-push error");
    return fail(500, "Không gửi được thông báo.");
  }
});
