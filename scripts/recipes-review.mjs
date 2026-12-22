// Trang đối chiếu + SQL seed cho Công thức chép tay (spec docs/specs/game-pha-che.md §3).
// Đọc .local-artifacts/recipes/{a,b,toppings}.json (dữ liệu thật, gitignore; file này KHÔNG chứa dữ liệu) →
//   .local-artifacts/recipes/review.html: mỗi món ảnh trang gốc bên trái, bên phải các bước + mọi tổ hợp size × đường × đá
//   .local-artifacts/recipes/seed.sql: upsert recipes (theo tên) + recipe_toppings (theo item), chạy lại được.
// Chạy từ gốc repo: node scripts/recipes-review.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { INGREDIENTS } from "../src/recipes/ingredients.ts";

const ROOT = new URL("../", import.meta.url);
const DIR = new URL(".local-artifacts/recipes/", ROOT);
const PAGES = new URL(".local-artifacts/tmp/ct/", ROOT); // ảnh trang: pNN.png hoặc hNN.png

const read = (f) =>
  existsSync(new URL(f, DIR))
    ? JSON.parse(readFileSync(new URL(f, DIR), "utf8"))
    : [];
const recipes = [...read("a.json"), ...read("b.json")];
const toppings = read("toppings.json");
if (!recipes.length)
  throw new Error("Chưa có a.json/b.json trong .local-artifacts/recipes/");

const ICE_TEXT = {
  nhieu: "Nhiều đá",
  binhthuong: "Đá bình thường",
  it: "Ít đá",
  khong: "Không đá",
};
const UNIT_TEXT = {
  va: "vá",
  cc: "cc",
  ml: "ml",
  g: "g",
  mieng: "miếng",
  lat: "lát",
  vien: "viên",
  tam: "tấm",
  cai: "cái",
};
const KIND_TEXT = {
  cup: "Lấy ly, dán tem",
  topping: "Múc",
  pour: "Rót",
  ice: "Cho đá",
  muddle: "Dầm",
  stir: "Khuấy",
  transfer: "Đổ ca trà vào ly",
  add: "Thêm",
  lid: "Đậy nắp, dán băng keo",
  seal: "Ép ly",
  shake: "Lắc đều",
};
const LID_TEXT = { bang: "nắp bằng", cheese: "nắp kem cheese" };

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
  );
const itemName = (id) => INGREDIENTS[id]?.name ?? `${id} (id lạ)`;
const amountText = (a) =>
  a == null
    ? "bỏ"
    : "full" in a
      ? "đầy ly"
      : "mark" in a
        ? `vạch ${a.mark}`
        : `${a.n} ${UNIT_TEXT[a.unit] ?? a.unit}`;
const whenText = (w) =>
  [
    w.size && `size ${w.size.join("/")}`,
    w.sugar && `${w.sugar.join("/")}% đường`,
    w.ice && w.ice.map((i) => ICE_TEXT[i]).join("/"),
    w.addon && `có ${w.addon.map(itemName).join("/")}`,
  ]
    .filter(Boolean)
    .join(", ") || "mọi đơn";

// Chọn lượng như resolveRecipe (không topping gọi thêm): dòng cases đầu khớp thắng; null = bỏ bước.
const matches = (w, o) =>
  !w ||
  ((!w.size || w.size.includes(o.size)) &&
    (!w.sugar || w.sugar.includes(o.sugar)) &&
    (!w.ice || w.ice.includes(o.ice)) &&
    (!w.addon || w.addon.some((x) => o.addons.includes(x))));
function resolveAmount(step, o) {
  if (!matches(step.when, o)) return { skip: true };
  if (!step.amount) return { amount: undefined };
  if (!("cases" in step.amount)) return { amount: step.amount };
  const hit = step.amount.cases.find((c) => matches(c.when, o));
  return hit && hit.amount ? { amount: hit.amount } : { skip: true };
}

const stepLabel = (s) =>
  [
    KIND_TEXT[s.kind] ?? s.kind,
    s.item && s.kind !== "ice" && itemName(s.item),
    s.lid && `(${LID_TEXT[s.lid]})`,
    s.into === "pitcher" && "vào ca trà",
    s.coat && "(tráng ly)",
  ]
    .filter(Boolean)
    .join(" ");
const isVariable = (s) => Boolean(s.when || (s.amount && "cases" in s.amount));

function recipeBlock(r) {
  const nn = String(r.page).padStart(2, "0");
  const img = ["p", "h"]
    .map((p) => `${p}${nn}.png`)
    .find((f) => existsSync(new URL(f, PAGES)));
  const steps = r.steps
    .map((s, i) => {
      let detail = "";
      if (s.when) detail += ` <em>chỉ khi ${esc(whenText(s.when))}</em>`;
      if (s.amount && "cases" in s.amount)
        detail += `<ul>${s.amount.cases.map((c) => `<li>${esc(whenText(c.when))}: <b>${esc(amountText(c.amount))}</b></li>`).join("")}</ul>`;
      else if (s.amount) detail += `: <b>${esc(amountText(s.amount))}</b>`;
      if (s.note) detail += ` <span class="note">(${esc(s.note)})</span>`;
      return `<li><span class="${isVariable(s) ? "var" : ""}">${esc(stepLabel(s))}</span>${detail}</li>`;
    })
    .join("");
  const cols = r.steps
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => isVariable(s));
  const combos = r.sizes.flatMap((size) =>
    r.sugars.flatMap((sugar) =>
      r.ices.map((ice) => ({ size, sugar, ice, addons: [] }))
    )
  );
  const table = cols.length
    ? `<table><thead><tr><th>Size</th><th>Đường</th><th>Đá</th>${cols.map(({ s, i }) => `<th>${i + 1}. ${esc(stepLabel(s))}</th>`).join("")}</tr></thead><tbody>${combos
        .map(
          (o) =>
            `<tr><td>${o.size}</td><td>${o.sugar}%</td><td>${ICE_TEXT[o.ice]}</td>${cols
              .map(({ s }) => {
                const r2 = resolveAmount(s, o);
                return r2.skip
                  ? `<td class="skip">—</td>`
                  : `<td>${r2.amount ? esc(amountText(r2.amount)) : "✓"}</td>`;
              })
              .join("")}</tr>`
        )
        .join("")}</tbody></table>`
    : "<p>Không có bước nào đổi theo lựa chọn.</p>";
  const unclear = JSON.stringify(r).includes("CHƯA RÕ")
    ? ' <span class="flag">CHƯA RÕ</span>'
    : "";
  return `<section id="m${r.sort}-${r.page}"><div class="img">${img ? `<img loading="lazy" src="../tmp/ct/${img}" alt="Trang ${r.page}">` : "<p>Không có ảnh trang</p>"}</div><div class="body">
<h2>${esc(r.name)}${unclear}</h2>
<p class="meta">Trang ${r.page} · Nhóm ${esc(r.group)} · Size ${r.sizes.join(", ")} · Đường ${r.sugars.map((x) => x + "%").join(", ")} · ${r.ices.map((i) => ICE_TEXT[i]).join(", ")} · ${r.addons ? "nhận topping gọi thêm" : "không nhận topping gọi thêm"}</p>
<ol>${steps}</ol>
${r.notes.length ? `<p><b>Ghi chú:</b></p><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
${table}</div></section>`;
}

const doses = toppings.length
  ? `<section><div class="body"><h2>Liều topping gọi thêm</h2><table><thead><tr><th>Topping</th><th>Lượng</th><th>Gram (tài liệu)</th><th>Tráng ly</th></tr></thead><tbody>${toppings
      .map(
        (d) =>
          `<tr><td>${esc(itemName(d.item))}</td><td>${esc(amountText(d.amount))}</td><td>${d.grams ?? ""}</td><td>${d.coat ? "có" : ""}</td></tr>`
      )
      .join("")}</tbody></table></div></section>`
  : "";

const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Đối chiếu Công thức</title><style>
body{font:15px/1.5 system-ui,sans-serif;margin:0;color:#1d2a2a;background:#f6f7f5}
header{padding:16px 24px;background:#fff;border-bottom:1px solid #d9dedb}
section{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px;padding:20px 24px;border-bottom:1px solid #d9dedb;background:#fff;margin:12px 0}
.img img{width:100%;position:sticky;top:8px;border:1px solid #d9dedb}
h2{margin:0 0 4px}.meta{color:#55615f;margin:0 0 8px}
ol li{margin:2px 0}.var{text-decoration:underline dotted}.note{color:#55615f}
table{border-collapse:collapse;font-size:13px;margin-top:8px}th,td{border:1px solid #c7cecb;padding:3px 6px;text-align:left}
th{background:#eef1ef}.skip{color:#9aa3a0}.flag{background:#f4c542;font-size:12px;padding:1px 6px;border-radius:4px;vertical-align:middle}
@media(max-width:900px){section{grid-template-columns:1fr}}
</style></head><body><header><h1>Đối chiếu Công thức (${recipes.length} món)</h1>
<p>So từng món với ảnh trang gốc. Bước gạch chân đổi theo lựa chọn; bảng dưới mỗi món ghi lượng cho mọi tổ hợp (chưa có topping gọi thêm). "—" = bỏ bước. Sai chỗ nào: ghi tên món + bước để sửa JSON.</p></header>
${recipes.map(recipeBlock).join("\n")}
${doses}</body></html>
`;

// SQL: chỉ thêm/cập nhật, không xóa món không có trong file.
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const arr = (xs, type) =>
  `array[${xs.map((x) => (typeof x === "number" ? x : q(x))).join(",")}]::${type}[]`;
const sql = `-- Sinh bởi scripts/recipes-review.mjs từ .local-artifacts/recipes/*.json. Chạy lại được (upsert theo tên món / item).
begin;
insert into public.recipes (name, group_name, sort, sizes, sugars, ices, addons, steps, notes) values
${recipes
  .map(
    (r) =>
      `  (${q(r.name)}, ${q(r.group)}, ${r.sort}, ${arr(r.sizes, "text")}, ${arr(r.sugars, "integer")}, ${arr(r.ices, "text")}, ${r.addons}, ${q(JSON.stringify(r.steps))}::jsonb, ${arr(r.notes, "text")})`
  )
  .join(",\n")}
on conflict (name) do update set group_name = excluded.group_name, sort = excluded.sort, sizes = excluded.sizes,
  sugars = excluded.sugars, ices = excluded.ices, addons = excluded.addons, steps = excluded.steps, notes = excluded.notes;
${
  toppings.length
    ? `insert into public.recipe_toppings (item, amount, coat, sort, grams) values
${toppings.map((d, i) => `  (${q(d.item)}, ${q(JSON.stringify(d.amount))}::jsonb, ${Boolean(d.coat)}, ${d.sort ?? i + 1}, ${d.grams ?? "null"})`).join(",\n")}
on conflict (item) do update set amount = excluded.amount, coat = excluded.coat, sort = excluded.sort,
  grams = excluded.grams;`
    : ""
}
commit;
`;

writeFileSync(new URL("review.html", DIR), html);
writeFileSync(new URL("seed.sql", DIR), sql);
console.log(
  `review.html + seed.sql: ${recipes.length} món, ${toppings.length} topping`
);
