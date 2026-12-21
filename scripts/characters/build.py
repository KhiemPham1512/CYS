"""Dựng ảnh khách cho game pha chế từ ảnh CC0/Public domain trên Wikimedia Commons.

Đọc sources.json (id -> file Commons, giấy phép, crop tùy chọn), tải ảnh 1280px, tách nền bằng rembg,
đặt vào khung vuông 512px (chân sát đáy), lưu WebP <= 80 KB vào assets/brew/characters/, rồi viết
src/brew/characters/images.ts và assets/brew/characters/CREDITS.md.

Chạy (PowerShell, từ gốc repo):
  $env:U2NET_HOME='D:\\Cache\\u2net'; py -3 scripts/characters/build.py [id ...]
Thư viện: pip install --target D:\\Cache\\pylib "rembg[cpu]" pillow
"""
import io, json, os, sys, time, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, "D:/Cache/pylib")
os.environ.setdefault("U2NET_HOME", "D:/Cache/u2net")
from PIL import Image  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(os.path.dirname(__file__), "sources.json")
OUT = os.path.join(ROOT, "assets", "brew", "characters")
CACHE = "D:/Cache/brew-characters"
UA = {"User-Agent": "brew-game-asset-build/0.1 (local dev script)"}
SIZE, MAX_BYTES = 512, 80 * 1024


def get(url):
    for k in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(5 * (k + 1))
    raise RuntimeError("429: " + url)


def fetch(title):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, urllib.parse.quote(title, safe="") + ".jpg")
    if not os.path.exists(path):
        q = {"action": "query", "format": "json", "titles": title, "prop": "imageinfo",
             "iiprop": "url|extmetadata", "iiurlwidth": 1280}
        page = next(iter(json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q)))["query"]["pages"].values()))
        lic = page["imageinfo"][0]["extmetadata"]["LicenseShortName"]["value"]
        # Chỉ nhận CC0/Public domain: được sửa và đóng gói không cần xin phép.
        if not lic.lower().startswith(("cc0", "public domain")):
            raise SystemExit(f"{title}: giấy phép {lic} không dùng được")
        open(path, "wb").write(get(page["imageinfo"][0]["thumburl"]))
    return Image.open(path).convert("RGB")


def cutout(im, session):
    from rembg import remove

    rgba = remove(im, session=session, post_process_mask=True)
    a = rgba.getchannel("A").point(lambda v: 0 if v < 24 else v)
    rgba.putalpha(a)
    return rgba.crop(a.getbbox())


def place(sub, sink):
    """Khung vuông SIZE, chủ thể vừa khung, chân sát đáy (sink: phần dưới thò ra ngoài, tỉ lệ chiều cao)."""
    w, h = sub.size
    s = min(SIZE / w, SIZE / (h * (1 - sink)))
    sub = sub.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(sub, ((SIZE - sub.width) // 2, SIZE - sub.height + round(sub.height * sink)))
    return canvas


def head_anchor(im):
    """Đỉnh đầu ước lượng: vùng 22% chiều cao chủ thể phía trên (gồm cả hai tai), nón ngồi giữa hai tai."""
    a = im.getchannel("A")
    l, t, r, b = a.getbbox()
    band = a.crop((0, t, SIZE, t + max(4, round((b - t) * 0.22))))
    bl, _, br, _ = band.getbbox()
    y = t + (b - t) * 0.1
    return {"x": round((bl + br) / 2 / SIZE, 3), "y": round(y / SIZE, 3), "w": round((br - bl) * 0.6 / SIZE, 3)}


def save_webp(im, path):
    for q in (82, 74, 66, 58, 50, 42):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6, alpha_quality=80)
        if buf.tell() <= MAX_BYTES:
            break
    open(path, "wb").write(buf.getvalue())
    return buf.tell(), q


def write_index(src, meta):
    ids = sorted(meta)
    ts = ["// Sinh bởi scripts/characters/build.py: không sửa tay (sửa sources.json rồi chạy lại).",
          'import type { ImageSourcePropType } from "react-native";', "",
          "/** Vị trí đỉnh đầu trong khung vuông (tỉ lệ 0..1) để đội nón. */",
          "export type HeadAnchor = { x: number; y: number; w: number; tilt?: number };", "",
          "export type HatKind = \"cap\" | \"none\" | \"beanie\" | \"quaithao\";",
          "export type PropName = \"purse\" | \"money\" | \"phone\" | \"banana\" | \"mic\" | \"card\" | \"fish\";",
          "export type ExtraName = \"glasses\" | \"sunglasses\" | \"necktie\" | \"heart\";",
          "/** Phụ kiện cosplay: tâm (x, y) và bề ngang w theo tỉ lệ khung, r: độ xoay. */",
          "export type Extra = { e: ExtraName; x: number; y: number; w: number; r?: number };", "",
          "export type CharacterImage = {",
          "  src: ImageSourcePropType;",
          "  head: HeadAnchor;",
          "  hat?: HatKind; // mặc định nón quán",
          "  prop?: PropName; // mặc định ví/tiền/điện thoại theo id",
          "  extras?: Extra[];",
          "};", "",
          "export const CHARACTER_IMAGES: Record<string, CharacterImage> = {"]
    for i in ids:
        head = {**meta[i], **src[i].get("head", {})}
        extra = "".join(f", {k}: {json.dumps(src[i][k])}" for k in ("hat", "prop", "extras") if k in src[i])
        ts.append(f'  {i}: {{ src: require("../../../assets/brew/characters/{i}.webp"), head: {json.dumps(head)}{extra} }},')
    ts.append("};")
    open(os.path.join(ROOT, "src", "brew", "characters", "images.ts"), "w", encoding="utf-8", newline="\n").write("\n".join(ts) + "\n")
    md = ["# Nguồn ảnh khách (game pha chế)", "",
          "Ảnh chó/mèo thật lấy từ Wikimedia Commons, chỉ dùng ảnh CC0 hoặc Public domain (được sửa, tách nền và",
          "đóng gói trong app không cần xin phép; vẫn ghi tác giả và nguồn để rõ xuất xứ). Đã tách nền, thu nhỏ 512px, WebP.",
          "Dựng lại: `scripts/characters/build.py`.", "", "| Ảnh | Tác giả | Giấy phép | Nguồn |", "|---|---|---|---|"]
    for i in ids:
        s = src[i]
        md.append(f"| `{i}.webp` | {s['author'] or 'không ghi tên'} | {s['license']} | [{s['file']}]({s['page']}) |")
    md += ["", "Hình dán tâm trạng và tay cầm đồ: Fluent Emoji của Microsoft (MIT), xem `emoji/LICENSE`."]
    open(os.path.join(OUT, "CREDITS.md"), "w", encoding="utf-8", newline="\n").write("\n".join(md) + "\n")


FLUENT = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/"
EMOJI = {  # tên file -> đường dẫn ảnh 3D trong microsoft/fluentui-emoji (MIT)
    "anger": "Anger symbol/3D/anger_symbol_3d.png",
    "crying": "Loudly crying face/3D/loudly_crying_face_3d.png",
    "sparkles": "Sparkles/3D/sparkles_3d.png",
    "question": "Red question mark/3D/red_question_mark_3d.png",
    "sweat": "Sweat droplets/3D/sweat_droplets_3d.png",
    "hand": "Palm up hand/Default/3D/palm_up_hand_3d_default.png",
    "purse": "Purse/3D/purse_3d.png",
    "money": "Dollar banknote/3D/dollar_banknote_3d.png",
    "phone": "Mobile phone/3D/mobile_phone_3d.png",
    "banana": "Banana/3D/banana_3d.png",
    "sunglasses": "Sunglasses/3D/sunglasses_3d.png",
    "glasses": "Glasses/3D/glasses_3d.png",
    "necktie": "Necktie/3D/necktie_3d.png",
    "mic": "Microphone/3D/microphone_3d.png",
    "heart": "Red heart/3D/red_heart_3d.png",
    "fish": "Fish/3D/fish_3d.png",
    "card": "Card index/3D/card_index_3d.png",
}


def build_emoji():
    out = os.path.join(OUT, "emoji")
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "LICENSE"), "wb").write(get(FLUENT + "LICENSE"))
    for name, path in EMOJI.items():
        im = Image.open(io.BytesIO(get(FLUENT + "assets/" + urllib.parse.quote(path)))).convert("RGBA")
        im.resize((128, 128), Image.LANCZOS).save(os.path.join(out, name + ".webp"), "WEBP", quality=85, method=6)
        print("emoji", name)


def main():
    if sys.argv[1:] == ["emoji"]:
        return build_emoji()
    if sys.argv[1:] == ["anchors"]:  # chỉ tính lại vị trí nón từ ảnh đã dựng
        src = json.load(open(SRC, encoding="utf-8"))
        meta = {i: head_anchor(Image.open(os.path.join(OUT, i + ".webp")).convert("RGBA")) for i in src}
        json.dump(meta, open(os.path.join(CACHE, "meta.json"), "w"), indent=1)
        return write_index(src, meta)
    from rembg import new_session

    src = json.load(open(SRC, encoding="utf-8"))
    only = set(sys.argv[1:]) or set(src)
    os.makedirs(OUT, exist_ok=True)
    meta_path = os.path.join(CACHE, "meta.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for i in src:  # mất cache thì tính lại vị trí nón từ ảnh đã có, để images.ts vẫn đủ mọi khách
        if i not in meta and os.path.exists(os.path.join(OUT, i + ".webp")):
            meta[i] = head_anchor(Image.open(os.path.join(OUT, i + ".webp")).convert("RGBA"))
    sessions = {}
    for i in sorted(only):
        s = src[i]
        im = fetch(s["file"])
        if "crop" in s:  # tỉ lệ [trái, trên, phải, dưới] trên ảnh gốc
            l, t, r, b = s["crop"]
            im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
        model = s.get("model", "isnet-general-use")
        if model not in sessions:
            sessions[model] = new_session(model)
        sub = cutout(im, sessions[model])
        if "focus" in s:  # tỉ lệ [trái, trên, phải, dưới] trên ảnh đã tách nền: bỏ phần thừa, giữ đầu
            l, t, r, b = s["focus"]
            sub = sub.crop((round(l * sub.width), round(t * sub.height), round(r * sub.width), round(b * sub.height)))
            sub = sub.crop(sub.getchannel("A").getbbox())
        sq = place(sub, s.get("sink", 0))
        meta[i] = head_anchor(sq)
        n, q = save_webp(sq, os.path.join(OUT, i + ".webp"))
        print(f"{i}: {n // 1024} KB q{q} head={meta[i]}")
    meta = {k: v for k, v in meta.items() if k in src}
    json.dump(meta, open(meta_path, "w"), indent=1)
    write_index(src, meta)


if __name__ == "__main__":
    main()
