import { describe, expect, it } from "vitest";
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
} from "../../supabase/functions/send-push/logic.ts";
import type { Movement } from "../stock/ledger";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("parseRequest", () => {
  it("nhận 3 loại hợp lệ", () => {
    expect(parseRequest({ kind: "shift", message_id: UUID })).toEqual({
      kind: "shift",
      messageId: UUID,
    });
    expect(parseRequest({ kind: "expiry", thua: 1 })).toEqual({
      kind: "expiry",
    });
    expect(
      parseRequest({ kind: "update", versionName: "1.0.23", notes: "Sửa lỗi" })
    ).toEqual({ kind: "update", versionName: "1.0.23", notes: "Sửa lỗi" });
    expect(parseRequest({ kind: "update", versionName: "1.0.23" })).toEqual({
      kind: "update",
      versionName: "1.0.23",
      notes: "",
    });
  });

  it.each([
    null,
    "shift",
    [],
    {},
    { kind: "khac" },
    { kind: "shift" },
    { kind: "shift", message_id: "khong-phai-uuid" },
    { kind: "shift", message_id: 5 },
    { kind: "update" },
    { kind: "update", versionName: "" },
    { kind: "update", versionName: "abc" },
    { kind: "update", versionName: "1".repeat(21) },
    { kind: "update", versionName: "1.0", notes: 5 },
    { kind: "update", versionName: "1.0", notes: "x".repeat(501) },
  ])("từ chối %j", (body) => {
    expect(parseRequest(body)).toBeNull();
  });
});

const PEM_LABEL = ["PRIVATE", "KEY"].join(" ");

async function testAccount() {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const der = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey)
  );
  const b64 = Buffer.from(der).toString("base64");
  const pem = `-----BEGIN ${PEM_LABEL}-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END ${PEM_LABEL}-----\n`;
  return {
    publicKey: pair.publicKey,
    raw: JSON.stringify({
      project_id: "du-an-mau",
      client_email: "gui@du-an-mau.example",
      private_key: pem,
    }),
  };
}

describe("parseServiceAccount", () => {
  it("đọc đủ 3 trường", async () => {
    const { raw } = await testAccount();
    expect(parseServiceAccount(raw)?.project_id).toBe("du-an-mau");
  });
  it.each([
    undefined,
    "",
    "{hong",
    "[]",
    JSON.stringify({ project_id: "a", client_email: "b" }),
    JSON.stringify({ project_id: "a", client_email: "b", private_key: "x" }),
    JSON.stringify({
      project_id: "",
      client_email: "b",
      private_key: PEM_LABEL,
    }),
  ])("từ chối %s", (raw) => {
    expect(parseServiceAccount(raw)).toBeNull();
  });
});

describe("signGoogleJwt", () => {
  it("ký RS256 đúng claims, kiểm được bằng khóa công khai", async () => {
    const { raw, publicKey } = await testAccount();
    // JSON chứa \n dạng chữ như file tải từ Google
    const sa = parseServiceAccount(raw)!;
    const jwt = await signGoogleJwt(sa, 1_000);
    const [h, c, s] = jwt.split(".");
    const decode = (part: string) =>
      JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    expect(decode(h)).toEqual({ alg: "RS256", typ: "JWT" });
    expect(decode(c)).toEqual({
      iss: "gui@du-an-mau.example",
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_000,
      exp: 4_600,
    });
    expect(jwt).not.toMatch(/[=+/]/);
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      Buffer.from(s, "base64url"),
      new TextEncoder().encode(`${h}.${c}`)
    );
    expect(ok).toBe(true);
  });
});

describe("fcmMessage / isDeadToken", () => {
  it("gắn kênh theo loại", () => {
    expect(fcmMessage("tok", "shift", { title: "T", body: "B" })).toEqual({
      message: {
        token: "tok",
        notification: { title: "T", body: "B" },
        android: { priority: "HIGH", notification: { channel_id: "shift" } },
        data: { kind: "shift" },
      },
    });
  });
  it("token hết hạn: 404 hoặc UNREGISTERED", () => {
    expect(isDeadToken(404, null)).toBe(true);
    expect(
      isDeadToken(400, {
        error: { details: [{ errorCode: "UNREGISTERED" }] },
      })
    ).toBe(true);
    expect(isDeadToken(401, {})).toBe(false);
    expect(isDeadToken(500, "hong")).toBe(false);
    expect(isDeadToken(429, { error: { details: "x" } })).toBe(false);
  });
});

describe("chữ thông báo", () => {
  it("Bàn giao ca: tên người gửi, rút gọn, ảnh", () => {
    expect(shiftText("  An  ", "Hết   sữa\n tươi ", false)).toEqual({
      title: "Bàn giao ca · An",
      body: "Hết sữa tươi",
    });
    expect(shiftText(null, "", true)).toEqual({
      title: "Bàn giao ca",
      body: "Đã gửi một ảnh",
    });
    expect(shiftText(" ", "Kệ trên", true).body).toBe("[Ảnh] Kệ trên");
    const long = shiftText("x".repeat(50), "y".repeat(200), false);
    expect(long.title).toBe(`Bàn giao ca · ${"x".repeat(40)}`);
    expect(long.body).toBe(`${"y".repeat(120)}…`);
  });
  it("Hạn dùng: chỉ phần khác 0, không có gì thì không báo", () => {
    expect(expiryText({ expired: 0, soon: 0 })).toBeNull();
    expect(expiryText({ expired: 2, soon: 3 })).toEqual({
      title: "Hạn dùng",
      body: "2 món đã hết hạn · 3 món gần hết",
    });
    expect(expiryText({ expired: 0, soon: 1 })?.body).toBe("1 món gần hết");
  });
  it("Bản mới", () => {
    expect(updateText("1.0.23", "")).toEqual({
      title: "Có bản mới 1.0.23",
      body: "Mở app để tải bản mới.",
    });
    expect(updateText("1.0.23", " Sửa  lỗi ").body).toBe("Sửa lỗi");
  });
});

describe("expiryDigest", () => {
  const item = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    is_hidden: false,
    track_mfg_date: true,
    shelf_life: 10,
    shelf_life_unit: "day" as const,
    shelf_life_from_receipt_days: null,
    shelf_life_after_open: null,
    shelf_life_after_open_unit: "day" as const,
    ...over,
  });
  let seq = 0;
  const receive = (itemId: string, mfg: string): Movement => ({
    seq: ++seq,
    id: `m${seq}`,
    item_id: itemId,
    kind: "receive",
    qty: 2,
    qty_text: null,
    mfg_date: mfg,
    expected_qty: null,
    batch_id: null,
    created_at: "2026-11-01T03:00:00Z",
    entered_on: null,
    from_mfg_date: null,
    voids_id: null,
    created_by: "u1",
    note: null,
  });
  const today = "2026-12-14";

  it("đếm món (không đếm Lô) như màn Hạn dùng", () => {
    const items = [
      item("het"), // NSX 01/12 + 10 ngày: đã hết
      item("gan"), // NSX 06/12: hết khoảng 15/12, gần hết
      item("xa", { shelf_life: 12, shelf_life_unit: "month" }),
      item("an", { is_hidden: true }), // món ẩn: bỏ
      item("khui", { shelf_life: null, shelf_life_after_open: 7 }),
      item("ca-hai", { shelf_life_after_open: 7 }),
    ];
    const movements = [
      receive("het", "2026-12-01"),
      receive("het", "2026-11-30"), // Lô thứ hai cùng món: vẫn 1 món
      receive("gan", "2026-12-06"),
      receive("xa", "2026-12-01"),
      receive("an", "2026-11-01"),
      receive("ca-hai", "2026-11-01"), // Lô hết hạn
    ];
    const inUse = [
      { item_id: "khui", opened_on: "2026-12-08" }, // hết khoảng 14–15/12: gần hết
      { item_id: "ca-hai", opened_on: "2026-12-08" }, // gần hết nhưng đã đếm ở Hết hạn
      { item_id: "khong-co", opened_on: "2026-12-01" },
    ];
    expect(expiryDigest(items, movements, inUse, today)).toEqual({
      expired: 2,
      soon: 2,
    });
  });

  it("không có hàng thì 0", () => {
    expect(expiryDigest([item("a")], [], [], today)).toEqual({
      expired: 0,
      soon: 0,
    });
  });
});

describe("isWebPushEndpoint", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/du-lieu-mau",
    "https://web.push.apple.com/QBaBcDefMau",
    "https://updates.push.services.mozilla.com/wpush/v2/mau",
    "https://wns2-sg2p.notify.windows.com/w/?token=mau",
  ])("chấp nhận endpoint hợp lệ %s", (url) => {
    expect(isWebPushEndpoint(url)).toBe(true);
  });

  it.each([
    "http://web.push.apple.com/x",
    "https://web.push.apple.com.evil.example/x",
    "https://web.push.apple.com@evil.example/x",
    "https://u:p@web.push.apple.com/x",
    "https://u@web.push.apple.com/x",
    "https://:p@web.push.apple.com/x",
    "https://web.push.apple.com:8443/x",
    "https://a.b.notify.windows.com/x",
    "https://notify.windows.com/x",
    "rác",
    "",
  ])("từ chối endpoint xấu %s", (url) => {
    expect(isWebPushEndpoint(url)).toBe(false);
  });
});

describe("webPushPayload", () => {
  it("đóng gói JSON gồm kind, title, body", () => {
    const raw = webPushPayload("shift", {
      title: "Bàn giao ca · An",
      body: "Hết sữa tươi",
    });
    expect(JSON.parse(raw)).toEqual({
      kind: "shift",
      title: "Bàn giao ca · An",
      body: "Hết sữa tươi",
    });
    expect(
      JSON.parse(
        webPushPayload("expiry", {
          title: "Hạn dùng",
          body: "2 món đã hết hạn",
        })
      )
    ).toEqual({
      kind: "expiry",
      title: "Hạn dùng",
      body: "2 món đã hết hạn",
    });
  });
});

describe("webPushOptions", () => {
  it("trả ttl, urgency và topic theo loại", () => {
    expect(webPushOptions("shift")).toEqual({ ttl: 86400, urgency: "high" });
    expect(webPushOptions("expiry")).toEqual({
      ttl: 43200,
      urgency: "normal",
      topic: "expiry",
    });
    expect(webPushOptions("update")).toEqual({
      ttl: 86400,
      urgency: "normal",
    });
  });
});

describe("isGoneStatus", () => {
  it("chỉ true với 404 và 410", () => {
    expect(isGoneStatus(404)).toBe(true);
    expect(isGoneStatus(410)).toBe(true);
    expect(isGoneStatus(200)).toBe(false);
    expect(isGoneStatus(400)).toBe(false);
    expect(isGoneStatus(401)).toBe(false);
    expect(isGoneStatus(429)).toBe(false);
    expect(isGoneStatus(500)).toBe(false);
  });
});

describe("parseVapidKeys", () => {
  const validPublicKey = {
    kty: "EC",
    crv: "P-256",
    x: "x-khoa-cong-khai-mau",
    y: "y-khoa-cong-khai-mau",
  };
  const validPrivateKey = {
    ...validPublicKey,
    d: "d-khoa-bi-mat-mau",
  };

  it("đọc cặp JWK EC P-256 hợp lệ", () => {
    const raw = JSON.stringify({
      publicKey: validPublicKey,
      privateKey: validPrivateKey,
    });
    expect(parseVapidKeys(raw)).toEqual({
      publicKey: validPublicKey,
      privateKey: validPrivateKey,
    });
  });

  it.each([
    undefined,
    "",
    "{hong",
    "[]",
    "null",
    JSON.stringify({}),
    JSON.stringify({ publicKey: validPublicKey }),
    JSON.stringify({ privateKey: validPrivateKey }),
    JSON.stringify({ publicKey: null, privateKey: validPrivateKey }),
    JSON.stringify({ publicKey: validPublicKey, privateKey: null }),
    JSON.stringify({
      publicKey: { ...validPublicKey, kty: "RSA" },
      privateKey: validPrivateKey,
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, kty: "RSA" },
    }),
    JSON.stringify({
      publicKey: { ...validPublicKey, crv: "P-384" },
      privateKey: validPrivateKey,
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, crv: "P-384" },
    }),
    JSON.stringify({
      publicKey: { ...validPublicKey, x: "" },
      privateKey: validPrivateKey,
    }),
    JSON.stringify({
      publicKey: { ...validPublicKey, y: "" },
      privateKey: validPrivateKey,
    }),
    JSON.stringify({
      publicKey: { kty: "EC", crv: "P-256", x: 123, y: "y" },
      privateKey: validPrivateKey,
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, x: "" },
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, y: "" },
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: validPublicKey,
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, d: "" },
    }),
    JSON.stringify({
      publicKey: validPublicKey,
      privateKey: { ...validPrivateKey, d: 123 },
    }),
  ])("từ chối %s", (raw) => {
    expect(parseVapidKeys(raw)).toBeNull();
  });
});
