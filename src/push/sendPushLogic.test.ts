import { describe, expect, it } from "vitest";
import {
  expiryDue,
  expiryDueText,
  fcmMessage,
  isDeadToken,
  isGoneStatus,
  isWebPushEndpoint,
  parseRequest,
  parseServiceAccount,
  parseVapidKeys,
  shiftText,
  signGoogleJwt,
  useLines,
  useText,
  webPushOptions,
  webPushPayload,
} from "../../supabase/functions/send-push/logic.ts";
import type { Movement } from "../stock/ledger";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const UUID2 = "1f8fad5b-d9cb-469f-a165-70867728950e";
const makeUuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("parseRequest", () => {
  it("nhận 3 loại hợp lệ và khử trùng branch_ids", () => {
    expect(parseRequest({ kind: "shift", message_id: UUID })).toEqual({
      kind: "shift",
      messageId: UUID,
    });
    expect(
      parseRequest({ kind: "expiry", branch_ids: [UUID, UUID2, UUID] })
    ).toEqual({
      kind: "expiry",
      branchIds: [UUID, UUID2],
    });
    expect(
      parseRequest({
        kind: "expiry",
        branch_ids: Array.from({ length: 200 }, (_, i) => makeUuid(i)),
      })
    ).toEqual({
      kind: "expiry",
      branchIds: Array.from({ length: 200 }, (_, i) => makeUuid(i)),
    });
    expect(
      parseRequest({ kind: "use", branch_id: UUID, user_id: UUID2 })
    ).toEqual({
      kind: "use",
      branchId: UUID,
      userId: UUID2,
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
    { kind: "expiry" },
    { kind: "expiry", branch_ids: [] },
    { kind: "expiry", branch_ids: UUID },
    { kind: "expiry", branch_ids: [UUID, "khong-phai-uuid"] },
    { kind: "expiry", branch_ids: [123] },
    {
      kind: "expiry",
      branch_ids: Array.from({ length: 201 }, (_, i) => makeUuid(i)),
    },
    { kind: "use" },
    { kind: "use", branch_id: UUID },
    { kind: "use", user_id: UUID },
    { kind: "use", branch_id: "khong-phai-uuid", user_id: UUID },
    { kind: "use", branch_id: UUID, user_id: 5 },
    { kind: "update" },
    { kind: "update", versionName: "1.0.23", notes: "Sửa lỗi" },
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
  it("Hạn dùng có tag: tin mới thay tin cũ trên Android", () => {
    expect(
      fcmMessage("tok", "expiry", { title: "T", body: "B" }).message.android
        .notification
    ).toEqual({ channel_id: "expiry", tag: "expiry" });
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
  it("Hạn dùng sắp hết: nhãn ngày, cắt tên 40 ký tự, quá 8 món thì tóm tắt", () => {
    expect(expiryDueText([])).toBeNull();
    expect(
      expiryDueText([
        { name: "Sữa tươi", days: 0 },
        { name: "Trà xanh", days: 1 },
        { name: "Đào ngâm", days: 2 },
      ])
    ).toEqual({
      title: "Hạn dùng · sắp hết",
      body: "Sữa tươi (hôm nay), Trà xanh (1 ngày), Đào ngâm (2 ngày)",
    });
    expect(expiryDueText([{ name: `  ${"x".repeat(50)}  `, days: 0 }])).toEqual(
      {
        title: "Hạn dùng · sắp hết",
        body: `${"x".repeat(40)} (hôm nay)`,
      }
    );
    const nine = Array.from({ length: 9 }, (_, i) => ({
      name: `Món ${i + 1}`,
      days: i % 3,
    }));
    expect(expiryDueText(nine)?.body).toBe(
      "Món 1 (hôm nay), Món 2 (1 ngày), Món 3 (2 ngày), Món 4 (hôm nay), Món 5 (1 ngày), Món 6 (2 ngày), Món 7 (hôm nay), Món 8 (1 ngày) và 1 món khác"
    );
  });
  it("Ghi dùng: có hoặc không có tên người gửi, rút gọn tên và nội dung", () => {
    expect(useText("An", 1, [])).toBeNull();
    expect(
      useText("  An  ", 1, [
        { name: "Trà xanh", qty: "2 gói" },
        { name: "Sữa", qty: "1 hộp" },
      ])
    ).toEqual({
      title: "Ca 1 · An dùng",
      body: "2 gói Trà xanh, 1 hộp Sữa",
    });
    expect(useText(null, 2, [{ name: "Sữa", qty: "1 hộp" }])).toEqual({
      title: "Ca 2 · Ghi dùng",
      body: "1 hộp Sữa",
    });
    expect(useText("   ", 3, [{ name: "Sữa", qty: "1 hộp" }])?.title).toBe(
      "Ca 3 · Ghi dùng"
    );
    const long = useText("x".repeat(50), 1, [
      { name: "y".repeat(200), qty: "1 gói" },
    ])!;
    expect(long.title).toBe(`Ca 1 · ${"x".repeat(40)} dùng`);
    expect(long.body).toBe(`1 gói ${"y".repeat(154)}…`);
  });
});

describe("expiryDue", () => {
  const item = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    name: id,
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

  it("chỉ lấy món còn 0..2 ngày, chọn hạn nhỏ nhất mỗi món, bỏ món ẩn, tính cả đang dùng", () => {
    const items = [
      item("het", { name: "Đã hết" }), // NSX 04/12 + 10 = 13/12 (-1 ngày): bỏ
      item("hom-nay", { name: "Trà đen" }), // NSX 05/12 = 14/12 (0 ngày)
      item("mot-ngay", { name: "Sữa tươi" }), // NSX 06/12 = 15/12 (1 ngày)
      item("hai-ngay", { name: "Đào ngâm" }), // NSX 07/12 = 16/12 (2 ngày)
      item("ba-ngay", { name: "Còn xa" }), // NSX 08/12 = 17/12 (3 ngày): bỏ
      item("an", { name: "Món ẩn", is_hidden: true }),
      item("nhieu-lo", { name: "Bơ lạt" }),
      item("khui", {
        name: "Sữa khui",
        shelf_life: null,
        shelf_life_after_open: 7,
      }),
    ];
    const movements = [
      receive("het", "2026-12-04"),
      receive("hom-nay", "2026-12-05"),
      receive("mot-ngay", "2026-12-06"),
      receive("hai-ngay", "2026-12-07"),
      receive("ba-ngay", "2026-12-08"),
      receive("an", "2026-12-05"),
      receive("nhieu-lo", "2026-12-07"), // 2 ngày
      receive("nhieu-lo", "2026-12-06"), // 1 ngày -> lấy 1 ngày
    ];
    const inUse = [
      { item_id: "khui", opened_on: "2026-12-09" }, // 09/12 + 7 = 15/12 (1 ngày)
      { item_id: "khong-co", opened_on: "2026-12-09" },
    ];
    expect(expiryDue(items, movements, inUse, today)).toEqual([
      { name: "Trà đen", days: 0 },
      { name: "Bơ lạt", days: 1 },
      { name: "Sữa khui", days: 1 },
      { name: "Sữa tươi", days: 1 },
      { name: "Đào ngâm", days: 2 },
    ]);
  });

  it("không có hàng sắp hết thì rỗng", () => {
    expect(expiryDue([item("a")], [], [], today)).toEqual([]);
  });
});

describe("useLines", () => {
  const items = new Map([
    [
      "i1",
      {
        name: "Trà xanh",
        case_size: null,
        unit: "Gói",
        record_by_percent: false,
      },
    ],
    [
      "i2",
      {
        name: "Sữa tươi",
        case_size: 12,
        unit: "Hộp",
        record_by_percent: false,
      },
    ],
    [
      "i3",
      {
        name: "Mật ong",
        case_size: null,
        unit: "Chai",
        record_by_percent: false,
      },
    ],
  ]);

  it("gộp theo món giữ thứ tự, bỏ phiếu hủy, thiếu món hoặc tổng <= 0", () => {
    const voided = new Set(["u3"]);
    expect(
      useLines(
        [
          { id: "u1", item_id: "i1", qty: 1 },
          { id: "u2", item_id: "i2", qty: 1 },
          { id: "u3", item_id: "i2", qty: 5 },
          { id: "u4", item_id: "i1", qty: 1 },
          { id: "u5", item_id: "khong-co", qty: 3 },
          { id: "u6", item_id: "i3", qty: 0 },
        ],
        voided,
        items
      )
    ).toEqual([
      { name: "Trà xanh", qty: "2 gói" },
      { name: "Sữa tươi", qty: "1 hộp" },
    ]);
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
    expect(webPushOptions("use")).toEqual({
      ttl: 3600,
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
