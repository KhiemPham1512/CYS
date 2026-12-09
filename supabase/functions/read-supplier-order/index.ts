// Edge Function: đọc ảnh chụp màn hình đơn nhà cung cấp bằng Gemini, trả các dòng thô.
// Khóa GEMINI_API_KEY chỉ nằm ở secret của Edge Function, không có trong app hay repo.
// Chỉ thành viên đang hoạt động của Chi nhánh gọi được (kiểm bằng token của người gọi).
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  buildGeminiRequest,
  readWithFallback,
  validateImages,
  type ImageInput,
} from "./logic.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
const fail = (status: number, error: string) => json(status, { error });

const url = Deno.env.get("SUPABASE_URL")!;
const publishableKey = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!)[
  "default"
];
const geminiKey = Deno.env.get("GEMINI_API_KEY");
const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail(405, "Chỉ nhận POST");

  const authorization = req.headers.get("Authorization");
  if (!authorization) return fail(401, "Chưa đăng nhập");
  const userClient = createClient(url, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return fail(401, "Chưa đăng nhập");

  // 6 ảnh × 8 MB base64 + phần thừa JSON; chặn trước khi đọc body vào bộ nhớ.
  // shortcut: body không có Content-Length (chunked) không bị chặn ở đây; đổi sang đọc stream có đếm nếu bị lạm dụng.
  if (Number(req.headers.get("Content-Length") ?? 0) > 50_000_000)
    return fail(413, "Ảnh quá lớn");
  const body = (await req.json().catch(() => null)) as {
    branch_id?: string;
    images?: ImageInput[];
  } | null;
  if (
    !body ||
    typeof body.branch_id !== "string" ||
    !Array.isArray(body.images)
  )
    return fail(400, "Yêu cầu không hợp lệ");

  // RLS của branches chỉ trả dòng cho thành viên đang hoạt động (token người gọi).
  const { data: branch } = await userClient
    .from("branches")
    .select("id")
    .eq("id", body.branch_id)
    .maybeSingle();
  if (!branch) return fail(403, "Không có quyền");

  const valid = validateImages(body.images);
  if (!valid.ok) return fail(400, valid.error);
  if (!geminiKey)
    return fail(
      503,
      "Chưa cấu hình đọc ảnh. Tự so phiếu với đơn đã đặt hoặc báo Quản trị."
    );

  // Giới hạn lượt mỗi Người dùng mỗi ngày (hàm SQL take_read_quota); kiểm sau khi ảnh hợp lệ để yêu cầu hỏng không mất lượt.
  const { data: allowed, error: quotaError } = await userClient.rpc(
    "take_read_quota",
    { p_branch_id: body.branch_id, p_count: body.images.length }
  );
  if (quotaError) {
    console.error("take_read_quota", quotaError.message);
    return fail(500, "Không kiểm được lượt đọc ảnh. Thử lại sau.");
  }
  if (!allowed)
    return fail(
      429,
      "Hết lượt đọc ảnh hôm nay. Thử lại ngày mai hoặc tự so phiếu với đơn đã đặt."
    );

  // Model chính quá tải, lỗi hoặc đứng hình: chờ 12s rồi thử model nhẹ hơn (chờ tới 40s).
  const payload = JSON.stringify(buildGeminiRequest(body.images));
  const { reached, parsed, errors } = await readWithFallback(
    async (m, timeoutMs) => {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: payload,
          signal: AbortSignal.timeout(timeoutMs),
        }
      );
      return { status: res.status, body: () => res.json() };
    },
    [
      [model, 12_000],
      [FALLBACK_MODEL, 40_000],
    ]
  );
  if (!parsed.ok) console.error("gemini", errors.join(" | ")); // chỉ mã lỗi và thông báo ngắn, không có ảnh
  if (!reached)
    return fail(502, "Không kết nối được dịch vụ đọc ảnh. Thử lại sau.");
  if (!parsed.ok) return fail(502, parsed.error);
  return json(200, { lines: parsed.lines });
});
