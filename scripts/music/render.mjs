// Render nhạc nền game từ scripts/music/songs.mjs thành assets/brew/music/<tên>.mp3.
// Chạy: node scripts/music/render.mjs [tên bài ...]   (không ghi tên = cả 8 bài)
// Cần: soundfont GeneralUser GS 2.0.3 ở D:/Cache/soundfonts/ (hoặc biến MUSIC_SF), ffmpeg (biến FFMPEG).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  SpessaSynthProcessor,
  SoundBankLoader,
  audioToWav,
} from "spessasynth_core";
import { glide, lateVibrato, wrapTail } from "./lib.mjs";
import { SONGS } from "./songs.mjs";

const SR = 44100;
const SF = process.env.MUSIC_SF ?? "D:/Cache/soundfonts/GeneralUser-GS.sf2";
const FFMPEG =
  process.env.FFMPEG ??
  "D:/Tools/ffmpeg/ffmpeg-master-latest-win64-gpl/bin/ffmpeg.exe";
const TMP = ".local-artifacts/tmp/music";
const OUT = "assets/brew/music";
const TARGET_LUFS = -16;
const MAX_PEAK = 0.89; // -1 dBFS

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Song → [L, R] Float32Array, đã nối đuôi (bài lặp) hoặc mờ dần cuối (bài một lần). */
async function renderSong(song, bank) {
  const synth = new SpessaSynthProcessor(SR);
  synth.soundBankManager.addSoundBank(bank, "main");
  await synth.ready;
  const spb = (60 / song.bpm) * SR; // mẫu âm mỗi phách
  const loopLen = Math.round(song.bars * (song.beatsPerBar ?? 4) * spb);
  const total = loopLen + Math.round((song.tail ?? 3) * SR);
  const rand = rng(song.name.length * 7919);

  const cmds = [];
  for (const [chKey, c] of Object.entries(song.channels)) {
    const ch = Number(chKey);
    if (c.bank) synth.controllerChange(ch, 0, c.bank);
    synth.programChange(ch, c.p);
    synth.controllerChange(ch, 7, c.v ?? 100);
    synth.controllerChange(ch, 10, c.pan ?? 64);
    synth.controllerChange(ch, 91, c.rev ?? 40);
    synth.controllerChange(ch, 93, c.cho ?? 0);
    if (c.vib) synth.controllerChange(ch, 1, c.vib); // rung (mod wheel)
  }
  for (const e of song.events) {
    const c = song.channels[e.ch];
    if (!c) throw new Error(`${song.name}: kênh ${e.ch} chưa khai báo`);
    let beat = e.beat;
    // swing nốt móc kép lẻ (vị trí .25/.75 của phách); 1 = nhịp ba
    if (c.swing && Math.abs((beat % 0.5) - 0.25) < 1e-6) beat += c.swing / 12;
    const jitter = c.human ? (rand() - 0.5) * c.human * 0.002 * SR : 0;
    const at = Math.max(0, Math.round(beat * spb + jitter));
    const vel = Math.max(
      1,
      Math.min(
        127,
        Math.round(e.vel + (c.human ? (rand() - 0.5) * c.human : 0))
      )
    );
    // kind: 0 tắt nốt, 1 uốn cao độ, 2 bật nốt (cùng thời điểm thì làm theo thứ tự này)
    cmds.push({ at, kind: 2, ch: e.ch, note: e.note, vel });
    if (e.ch !== 9)
      cmds.push({
        at: at + Math.max(1, Math.round(e.dur * (c.gate ?? 0.92) * spb)),
        kind: 0,
        ch: e.ch,
        note: e.note,
      });
    if (c.slide)
      // kênh có luyến phải là một bè đơn (uốn cao độ áp cho cả kênh)
      for (const g of glide(e.dur, c.slide, SR))
        cmds.push({ at: at + g.offset, kind: 1, ch: e.ch, value: g.value });
    if (c.lateVib)
      // rung muộn kiểu người thổi sáo (CC1); kênh này cũng phải là một bè đơn
      for (const v of lateVibrato(e.dur, c.lateVib, spb, SR))
        cmds.push({
          at: at + v.offset,
          kind: 1,
          ch: e.ch,
          cc: 1,
          value: v.value,
        });
  }
  cmds.sort((a, b) => a.at - b.at || a.kind - b.kind);

  const L = new Float32Array(total);
  const R = new Float32Array(total);
  let pos = 0;
  let k = 0;
  while (pos < total) {
    while (k < cmds.length && cmds[k].at <= pos) {
      const m = cmds[k++];
      if (m.kind === 2) synth.noteOn(m.ch, m.note, m.vel);
      else if (m.kind === 1 && m.cc)
        synth.controllerChange(m.ch, m.cc, m.value);
      else if (m.kind === 1) synth.pitchWheel(m.ch, m.value);
      else synth.noteOff(m.ch, m.note);
    }
    const next = k < cmds.length ? cmds[k].at : total;
    const n = Math.max(1, Math.min(128, next - pos, total - pos));
    synth.process(L, R, pos, n);
    pos += n;
  }

  if (song.loop === false) {
    const fade = Math.round(SR * 1.5);
    for (let i = 0; i < fade; i++) {
      const g = 1 - i / fade;
      L[total - fade + i] *= g;
      R[total - fade + i] *= g;
    }
    return [L, R];
  }
  return [wrapTail(L, loopLen), wrapTail(R, loopLen)];
}

function ffmpeg(args) {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-nostats", ...args], {
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`ffmpeg lỗi: ${r.stderr}`);
  return r.stderr;
}

const loudness = (file) => {
  const log = ffmpeg(["-i", file, "-af", "ebur128", "-f", "null", "-"]);
  return Number([...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1]);
};

const writeWav = (file, chs) =>
  fs.writeFileSync(
    file,
    Buffer.from(audioToWav(chs, SR, { normalizeAudio: false }))
  );

// --solo: render riêng từng kênh của bài ra .local-artifacts/tmp/music/stems/ (để người nghe chỉ ra nhạc cụ có vấn đề)
const solo = process.argv.includes("--solo");
const only = process.argv.slice(2).filter((a) => a !== "--solo");
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
if (solo) fs.mkdirSync(path.join(TMP, "stems"), { recursive: true });
const raw = fs.readFileSync(SF);
const bank = SoundBankLoader.fromArrayBuffer(
  raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)
);

async function encode(song, name, mp3) {
  const t0 = Date.now();
  const chs = await renderSong(song, bank);
  const wav = path.join(TMP, `${name}.wav`);
  writeWav(wav, chs);
  let peak = 0;
  for (const c of chs) for (const v of c) peak = Math.max(peak, Math.abs(v));
  const gain = Math.min(
    10 ** ((TARGET_LUFS - loudness(wav)) / 20),
    MAX_PEAK / peak
  );
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= gain;
  writeWav(wav, chs);
  ffmpeg([
    "-y",
    "-loglevel",
    "error",
    "-i",
    wav,
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "112k",
    mp3,
  ]);
  if (solo) fs.rmSync(wav);
  const secs = chs[0].length / SR;
  console.log(
    `${name.padEnd(14)} ${secs.toFixed(1)} s  ${(fs.statSync(mp3).size / 1024).toFixed(0)} KB  ` +
      `${loudness(mp3).toFixed(1)} LUFS  peak ${(20 * Math.log10(peak * gain)).toFixed(1)} dBFS (gốc ${(20 * Math.log10(peak)).toFixed(1)})  (${Date.now() - t0} ms)`
  );
}

for (const song of SONGS.filter((s) => !only.length || only.includes(s.name))) {
  if (!solo) {
    await encode(song, song.name, path.join(OUT, `${song.name}.mp3`));
    continue;
  }
  for (const ch of [...new Set(song.events.map((e) => e.ch))].sort(
    (a, b) => a - b
  )) {
    const name = `${song.name}-kenh${ch}`;
    await encode(
      { ...song, events: song.events.filter((e) => e.ch === ch) },
      name,
      path.join(TMP, "stems", `${name}.mp3`)
    );
  }
}
