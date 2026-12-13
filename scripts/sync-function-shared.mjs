// Chép logic Hạn dùng của app sang supabase/functions/_shared để Edge Function send-push dùng đúng một quy tắc.
// Deno cần đuôi .ts ở import tương đối nên thêm đuôi khi chép. Dùng (từ gốc repo): node scripts/sync-function-shared.mjs
// Test src/push/sharedSync.test.ts báo lệch khi sửa src/stock mà quên chạy lại script.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const SHARED = [
  "src/stock/expiry.ts",
  "src/stock/ledger.ts",
  "src/stock/qty.ts",
  "src/lib/database.types.ts",
];

export const target = (file) =>
  file.replace(/^src\//, "supabase/functions/_shared/");

// Bỏ \r: máy Windows checkout CRLF còn Prettier (pre-commit) ghi LF, so khớp theo nội dung.
export const withTsExtensions = (text) =>
  text
    .replace(/\r\n/g, "\n")
    .replace(/(from\s+"\.{1,2}\/[^"]+?)(?<!\.ts)"/g, '$1.ts"');

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  for (const file of SHARED) {
    const out = target(file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, withTsExtensions(readFileSync(file, "utf8")));
    console.log(`OK ${out}`);
  }
}
