// Bộ soạn nhạc tối giản cho scripts/music/render.mjs: nốt tính theo phách (beat), một sự kiện = { beat, note, dur, vel }.

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" → 60, "F#3" → 54, "Bb2" → 46. */
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Nốt sai: ${name}`);
  return (
    12 * (Number(m[3]) + 1) +
    STEP[m[1]] +
    (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0)
  );
}

const QUALITY = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  5: [0, 7],
  7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 4, 7, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  9: [0, 4, 7, 10, 14],
  dim: [0, 3, 6],
};

/** "Am7" ở quãng 3 → [57, 60, 64, 67] (gốc nằm ở quãng `oct`). */
export function chord(sym, oct) {
  const m = /^([A-G][#b]?)(.*)$/.exec(sym);
  const q = m && QUALITY[m[2]];
  if (!q) throw new Error(`Hợp âm sai: ${sym}`);
  const root = midi(`${m[1]}${oct}`);
  return q.map((i) => root + i);
}

const num = (s) =>
  s.includes("/")
    ? Number(s.split("/")[0]) / Number(s.split("/")[1])
    : Number(s);

// Một token "X:dur" + hậu tố ! (nhấn) hoặc ? (nhẹ); trả về danh sách cao độ (rỗng = nghỉ).
function tokens(text, at, vel, toNotes) {
  const out = [];
  let beat = at;
  let dur = 1;
  for (const raw of text.trim().split(/\s+/)) {
    const accent = raw.endsWith("!") ? 20 : raw.endsWith("?") ? -30 : 0;
    const tok = accent ? raw.slice(0, -1) : raw;
    const [p, d] = tok.split(":");
    if (d) dur = num(d);
    if (p !== "r")
      for (const note of toNotes(p))
        out.push({ beat, note, dur, vel: vel + accent });
    beat += dur;
  }
  return { out, end: beat };
}

/** Giai điệu: "C4:1 r:.5 E4+G4:1/2 D4" (độ dài tính bằng phách, bỏ trống = như nốt trước). */
export function seq(text, at = 0, vel = 90) {
  return tokens(text, at, vel, (p) => p.split("+").map(midi)).out;
}

/**
 * Lặp mẫu (lặp lại cho đủ) theo từng hợp âm của `prog`; mỗi hợp âm kéo `beatsPer` phách.
 * Token là chỉ số nốt hợp âm (0 = gốc), vượt số nốt thì lên quãng tám; "^" lên, "_" xuống một quãng tám; "0+1+2" bấm cùng lúc.
 */
export function pattern(
  prog,
  text,
  { oct = 4, beatsPer = 4, at = 0, vel = 80 } = {}
) {
  return prog.flatMap((sym, i) => {
    const notes = chord(sym, oct);
    const pick = (t) => {
      const shift =
        (t.match(/\^/g) || []).length - (t.match(/_/g) || []).length;
      const k = Number(t.replace(/[\^_]/g, ""));
      return (
        notes[k % notes.length] + 12 * (Math.floor(k / notes.length) + shift)
      );
    };
    const out = [];
    const end = at + (i + 1) * beatsPer;
    for (let t = at + i * beatsPer; t < end - 1e-9;) {
      const ev = tokens(text, t, vel, (p) => p.split("+").map(pick));
      out.push(
        ...ev.out
          .filter((e) => e.beat < end - 1e-9)
          .map((e) => ({ ...e, dur: Math.min(e.dur, end - e.beat) }))
      );
      t = ev.end;
    }
    return out;
  });
}

export const KIT = {
  kick: 36,
  rim: 37,
  snare: 38,
  clap: 39,
  hat: 42,
  pedal: 44,
  open: 46,
  lowTom: 45,
  midTom: 47,
  highTom: 50,
  crash: 49,
  ride: 51,
  china: 52,
  tamb: 54,
  cowbell: 56,
  shaker: 70,
  hiBongo: 60,
  loBongo: 61,
  muteConga: 62,
  hiConga: 63,
  loConga: 64,
  claves: 75,
  hiBlock: 76,
  loBlock: 77,
  triangle: 81,
};

/** Trống: mỗi chuỗi là một ô nhịp (độ dài chuỗi = số bước), x thường, X nhấn, o nhẹ, . nghỉ. */
export function drums(bars, parts, { beatsPerBar = 4, at = 0 } = {}) {
  const out = [];
  for (const [name, pat] of Object.entries(parts)) {
    const note = KIT[name] ?? Number(name);
    const step = beatsPerBar / pat.length;
    for (let b = 0; b < bars; b++)
      [...pat].forEach((c, i) => {
        const vel = c === "X" ? 120 : c === "x" ? 95 : c === "o" ? 55 : 0;
        if (vel)
          out.push({
            beat: at + b * beatsPerBar + i * step,
            note,
            dur: step,
            vel,
          });
      });
  }
  return out;
}

/** Dời toàn bộ sự kiện thêm `by` phách. */
export const shift = (events, by) =>
  events.map((e) => ({ ...e, beat: e.beat + by }));

/** Cộng phần sau `len` mẫu (đuôi vang) vào đầu, để khi lặp không bị cụt tiếng. */
export function wrapTail(data, len) {
  const out = data.slice(0, len);
  for (let i = len; i < data.length; i++) out[(i - len) % len] += data[i];
  return out;
}

/**
 * Luyến kiểu đàn bầu/đàn nhị/sáo: nốt từ 1/2 phách trở lên vuốt từ thấp hơn `slide` nửa cung về đúng nốt trong ~0,12 s;
 * nốt ngắn hơn về thẳng giữa. Trả về các lệnh uốn cao độ { offset (mẫu âm sau lúc bật nốt), value (0..16383, 8192 = giữa) }
 * theo tầm uốn mặc định ±2 nửa cung.
 */
export function glide(dur, slide, sr) {
  if (dur < 0.5) return [{ offset: 0, value: 8192 }];
  return Array.from({ length: 9 }, (_, j) => ({
    offset: Math.round((j * 0.12 * sr) / 8),
    value: Math.max(0, Math.round(8192 - ((8192 * slide) / 2) * (1 - j / 8))),
  }));
}

/**
 * Láy kiểu người thổi sáo: trước nốt dài (từ 1,5 phách) thứ 1, 3, 5… chèn một nốt hoa mỹ 1/8 phách là nốt kế trên
 * trong chính câu (nốt cao nhất thì lấy nốt kế dưới), để nốt láy không lạc âm giai.
 */
export function ornament(events) {
  const pitches = [...new Set(events.map((e) => e.note))].sort((a, b) => a - b);
  let long = 0;
  return events.flatMap((e) => {
    if (e.dur < 1.5 || long++ % 2) return [e];
    const grace =
      pitches.find((p) => p > e.note) ??
      pitches.filter((p) => p < e.note).at(-1) ??
      e.note + 2;
    return [
      { ...e, dur: 1 / 8, note: grace, vel: e.vel - 15 },
      { ...e, beat: e.beat + 1 / 8, dur: e.dur - 1 / 8 },
    ];
  });
}

/** Rung muộn: tắt rung lúc bật nốt; nốt từ 1 phách trở lên rung tăng dần tới `depth` (CC1) từ 0,45 s đến 0,85 s. */
export function lateVibrato(dur, depth, spb, sr) {
  const out = [{ offset: 0, value: 0 }];
  if (dur < 1) return out;
  for (let j = 1; j <= 8; j++) {
    const offset = Math.round((0.4 + j * 0.05) * sr);
    if (offset < dur * spb)
      out.push({ offset, value: Math.round((depth * j) / 8) });
  }
  return out;
}
