// 8 bài nhạc nền game (MusicTrack ở src/brew/engine/types.ts). Giai điệu tự sáng tác theo phong cách;
// riêng "splash" là Jingle Bells (James Lord Pierpont, 1857, phạm vi công cộng), hòa âm tự viết.
// Mỗi ô nhịp viết một chuỗi, tổng độ dài = số phách của ô nhịp. Chương trình nhạc cụ theo General MIDI (0 = Piano).
import { drums, ornament, pattern, seq } from "./lib.mjs";

const on = (ch, events) => events.map((e) => ({ ...e, ch }));
// Mỗi chuỗi là một ô dài `len` phách, đặt cố định theo thứ tự; ô viết dài quá thì báo lỗi ngay.
const line = (bars, at = 0, vel = 90, len = 4) =>
  bars.flatMap((bar, i) => {
    const ev = seq(bar, at + i * len, vel);
    const over = ev.find((e) => e.beat + e.dur > at + (i + 1) * len + 1e-6);
    if (over) throw new Error(`Ô nhịp dài quá ${len} phách: "${bar}"`);
    return ev;
  });
const twice = (a) => [...a, ...a];

// ---------- splash: Jingle Bells, Sol trưởng, 160 bpm, 48 ô nhịp ----------
function splash() {
  const verseMel = [
    "D4:1 B4 A4 G4 D4:3 D4:1/2 D4",
    "D4:1 B4 A4 G4 E4:4",
    "E4:1 C5 B4 A4 F#4:4",
    "D5:1 D5 C5 A4 B4:4",
    "D4:1 B4 A4 G4 D4:4",
    "D4:1 B4 A4 G4 E4:3 E4:1",
    "E4:1 C5 B4 A4 D5 D5 D5 D5",
    "E5:1 D5 C5 A4 G4:2 D5:2",
  ];
  const chorusMel = [
    "B4:1 B4 B4:2 B4:1 B4 B4:2",
    "B4:1 D5 G4:3/2 A4:1/2 B4:4",
    "C5:1 C5 C5:3/2 C5:1/2 C5:1 B4 B4 B4:1/2 B4:1/2",
    "B4:1 A4 A4 B4 A4:2 D5:2",
    "B4:1 B4 B4:2 B4:1 B4 B4:2",
    "B4:1 D5 G4:3/2 A4:1/2 B4:4",
    "C5:1 C5 C5:3/2 C5:1/2 C5:1 B4 B4 B4:1/2 B4:1/2",
    "D5:1 D5 C5 A4 G4:4",
  ];
  const verse = [
    "G",
    "G",
    "G",
    "C",
    "C",
    "D7",
    "D7",
    "G",
    "G",
    "G",
    "G",
    "C",
    "C",
    "D7",
    "D7",
    "G",
  ];
  const chorus = [
    "G",
    "G",
    "G",
    "G",
    "C",
    "G",
    "A7",
    "D7",
    "G",
    "G",
    "G",
    "G",
    "C",
    "G",
    "D7",
    "G",
  ];
  const prog = [...verse, ...chorus, ...chorus];
  return {
    name: "splash",
    bpm: 160,
    bars: 48,
    channels: {
      0: { p: 71, v: 100, rev: 50 }, // clarinet: lời 1
      1: { p: 9, v: 105, rev: 60 }, // glockenspiel
      2: { p: 0, v: 80, pan: 52 }, // piano đệm
      3: { p: 32, v: 105 }, // bass
      4: { p: 48, v: 70, rev: 70 }, // dàn dây
      5: { p: 61, v: 95, pan: 76, rev: 50 }, // kèn đồng: điệp khúc 2
      6: { p: 40, v: 85, pan: 40, rev: 70, gate: 0.97 }, // violin
      9: { p: 0, v: 90, rev: 30 },
    },
    events: [
      ...on(0, line(verseMel, 0, 90, 8)),
      ...on(1, line(chorusMel, 64, 95, 8)),
      ...on(
        6,
        line(chorusMel, 64, 75, 8).map((e) => ({ ...e, note: e.note + 12 }))
      ),
      ...on(5, line(chorusMel, 128, 100, 8)),
      ...on(
        1,
        line(chorusMel, 128, 80, 8).map((e) => ({ ...e, note: e.note + 12 }))
      ),
      ...on(3, pattern(prog, "0:1 r 2_:1 r", { oct: 2, beatsPer: 4, vel: 95 })),
      ...on(
        2,
        pattern(prog, "r:1 0+1+2:1 r:1 0+1+2:1", {
          oct: 4,
          beatsPer: 4,
          vel: 70,
        })
      ),
      ...on(
        4,
        pattern(prog.slice(16), "0+1+2:4", {
          oct: 4,
          beatsPer: 4,
          at: 64,
          vel: 55,
        })
      ),
      ...on(
        9,
        drums(16, {
          kick: "x.......x.......",
          snare: "....o.......o...",
          tamb: "x.o.x.o.x.o.x.o.",
        })
      ),
      ...on(
        9,
        drums(
          32,
          {
            kick: "x.......x.......",
            snare: "....x.......x...",
            tamb: "x.x.x.x.x.x.x.x.",
            triangle: "x...............",
          },
          { at: 64 }
        )
      ),
      ...on(9, drums(1, { crash: "X..............." }, { at: 64 })),
      ...on(9, drums(1, { crash: "X..............." }, { at: 128 })),
      ...on(9, drums(1, { snare: "........o.x.x.XX" }, { at: 124 })),
    ],
  };
}

// ---------- lofi: piano + violin kiểu jazz Nhật nhẹ nhàng, Đô trưởng, 120 bpm, 32 ô nhịp (piano A, A, B, A') ----------
function lofi() {
  const A = ["Fmaj7", "G7", "Em7", "Am7", "Dm7", "G7", "Cmaj7", "E7"];
  const B = ["Dm7", "Em7", "Fmaj7", "G7", "Em7", "A7", "Dm7", "G7"];
  const melA = [
    "A5:3/2 G5:1/2 E5:1 C5:1",
    "D5:1/2 E5:1/2 F5:1 B4:2",
    "G5:3/2 E5:1/2 B4:1 D5:1",
    "C5:2 E5:1 G5:1",
    "F5:3/2 E5:1/2 D5:1 A4:1",
    "B4:1/2 D5:1/2 F5:1 E5:1 D5:1",
    "E5:2 G5:1 B5:1",
    "G#5:3/2 E5:1/2 B4:2",
  ];
  const melB = [
    "A5:1 G5:1/2 F5:1/2 E5:1 D5:1",
    "E5:3/2 G5:1/2 B5:2",
    "C6:1 B5:1/2 A5:1/2 E5:2",
    "F5:1 E5:1 D5:1 G5:1",
    "B5:3/2 A5:1/2 G5:1 E5:1",
    "C#6:2 A5:1 G5:1",
    "F5:3/2 E5:1/2 D5:1 F5:1",
    "D5:2 F5:1 G5:1",
  ];
  const prog = [...A, ...A, ...B, ...A];
  return {
    name: "lofi",
    bpm: 120,
    bars: 32,
    channels: {
      0: { p: 0, v: 96, pan: 54, rev: 60, human: 6 }, // piano
      1: { p: 40, v: 100, pan: 74, rev: 75, gate: 0.98, human: 4 }, // violin
      2: { p: 33, v: 92, rev: 30, human: 4 }, // bass ngón
      3: { p: 49, v: 64, rev: 85 }, // dây chậm
      4: { p: 45, v: 80, pan: 40, rev: 60 }, // dây gảy
      9: { p: 32, v: 72, rev: 35, human: 8 }, // trống jazz
    },
    events: [
      ...on(0, pattern(prog, "0:1/4 2 3 4 5 4 3 2", { oct: 4, vel: 64 })),
      ...on(0, pattern(prog, "0:2 2:2", { oct: 2, vel: 70 })),
      ...on(
        2,
        pattern(prog.slice(8), "0:3/2 2_:1/2 r:1 0:1", {
          oct: 2,
          at: 32,
          vel: 80,
        })
      ),
      ...on(1, line(melA, 32, 88)),
      ...on(1, line(melB, 64, 92)),
      ...on(3, pattern(B, "0+1+2+3:4", { oct: 3, at: 64, vel: 52 })),
      ...on(
        1,
        line(melA, 96, 95).map((e) => ({ ...e, note: e.note + 12 }))
      ),
      ...on(
        4,
        pattern(A, "r:1 1:1/2 2:1/2 r:1 3:1", { oct: 4, at: 96, vel: 70 })
      ),
      ...on(
        9,
        drums(
          24,
          {
            kick: "x.......x.x.....",
            rim: "....o.......o...",
            ride: "x.o.x.o.x.o.x.o.",
          },
          { at: 32 }
        )
      ),
    ],
  };
}

// ---------- vpop: V-pop hiện đại pha nhạc cụ dân tộc Việt (đàn tranh, đàn bầu, sáo trúc, đàn nguyệt, mõ) trên nền trống 808,
// giai điệu ngũ cung La (La Đô Rê Mi Sol), 104 bpm, 32 ô nhịp (intro 4, verse 8, pre 4, điệp khúc 8, post 8) ----------
// Soundfont không có đàn Việt: đàn tranh = Koto, đàn bầu = Hawaiian Guitar + luyến + rung, sáo trúc = Tin Whistle + láy + rung muộn, đàn nguyệt = Mandolin.
function vpop() {
  const V = ["Am", "G", "Em", "Am"];
  const C = ["F", "G", "Em", "Am"];
  const pre = ["Dm", "Em", "F", "G"];
  const introMel = [
    "E5:3/2 D5:1/2 C5:1 A4:1",
    "D5:3/2 C5:1/2 A4:1 G4:1",
    "E4:1 G4:1 A4:1 C5:1",
    "A4:4",
  ];
  const verseMel = [
    "A4:1 C5:1/2 D5:1/2 E5:1 D5:1",
    "G4:1/2 A4:1/2 C5:1 D5:3/2 r:1/2",
    "E5:2 D5:1/2 E5:1/2 G5:1",
    "E5:3 r:1",
    "A5:1 G5:1/2 E5:1/2 D5:1 E5:1",
    "D5:1/2 C5:1/2 D5:1 G4:2",
    "G4:1/2 A4:1/2 C5:1 E5:1 D5:1",
    "A4:4",
  ];
  const preMel = [
    "D5:1/2 E5:1/2 G5:1/2 E5:1/2 D5:1 A4:1",
    "E5:1/2 G5:1/2 A5:1/2 G5:1/2 E5:1 G5:1",
    "A5:1/2 C6:1/2 A5:1/2 G5:1/2 A5:1 C6:1",
    "D6:2 C6:1/2 A5:1/2 G5:1",
  ];
  const hook = [
    "A5:1/2 A5:1/2 G5:1/2 A5:1/2 C6:1 A5:1",
    "G5:1/2 E5:1/2 D5:1/2 E5:1/2 G5:2",
    "E5:1/2 G5:1/2 A5:1 G5:1/2 E5:1/2 D5:1",
    "E5:3 r:1",
    "A5:1/2 A5:1/2 G5:1/2 A5:1/2 C6:1 D6:1",
    "C6:1/2 A5:1/2 G5:1/2 A5:1/2 D5:2",
    "E5:1/2 D5:1/2 E5:1/2 G5:1/2 A5:1 G5:1",
    "A5:4",
  ];
  const at = { verse: 16, pre: 48, chorus: 64, post: 96 };
  const loops = (p, n) => Array.from({ length: n }, () => p).flat();
  const chop =
    "0+1+2:1/4 r:1/4 0+1+2:1/4 r:3/4 0+1+2:1/4 r:1/4 0+1+2:1/2 r:1/2 1+2+3:1/4 r:3/4";
  const trap = {
    kick: "x......x..x.....",
    clap: "........x.......",
    hat: "x.x.x.x.x.x.xxxx",
  };
  const dance = {
    kick: "x...x...x...x...",
    clap: "....x.......x...",
    hat: "xxxxxxxxxxxxxxxx",
    open: "..x...x...x...x.",
  };
  const mo = { 76: "x...x...x.x.x..." }; // mõ (nốt 76 của kênh Wood Block)
  return {
    name: "vpop",
    bpm: 104,
    bars: 32,
    channels: {
      0: { p: 107, v: 95, pan: 46, rev: 55, human: 5 }, // đàn tranh
      1: { p: 39, v: 100, rev: 10 }, // synth bass 808
      2: { p: 75, bank: 24, v: 84, pan: 70, rev: 65, lateVib: 40 }, // sáo trúc (Tin Whistle)
      3: {
        p: 26,
        bank: 8,
        v: 96,
        pan: 60,
        rev: 70,
        slide: 2,
        vib: 70,
        gate: 0.98,
      }, // đàn bầu
      5: { p: 25, bank: 16, v: 82, pan: 82, rev: 40 }, // đàn nguyệt
      6: { p: 115, v: 80, pan: 36, rev: 30 }, // mõ
      7: { p: 107, v: 105, pan: 56, rev: 55 }, // đàn tranh dẫn điệp khúc
      9: { p: 25, v: 86, rev: 20 }, // TR-808
    },
    events: [
      ...on(0, pattern(V, "0:1/4 1 2 3 4 5 4 3", { oct: 4, vel: 70 })),
      ...on(2, ornament(line(introMel, 0, 92))),
      ...on(3, line(verseMel, at.verse, 95)),
      ...on(
        0,
        pattern(loops(V, 2), "0:1/2 2 4 2 3 2 4 1", {
          oct: 4,
          at: at.verse,
          vel: 75,
        })
      ),
      ...on(
        1,
        pattern(loops(V, 2), "0:3/2 0:1/2 r:1 0:1/2 2:1/2", {
          oct: 1,
          at: at.verse,
          vel: 105,
        })
      ),
      ...on(9, drums(8, trap, { at: at.verse })),
      ...on(6, drums(8, mo, { at: at.verse })),
      ...on(2, ornament(line(preMel, at.pre, 95))),
      ...on(0, pattern(pre, "0:1/4 1 2 3", { oct: 4, at: at.pre, vel: 72 })),
      ...on(1, pattern(pre, "0:1/2", { oct: 1, at: at.pre, vel: 100 })),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "x.x.x.x.x.x.x.x." },
          { at: at.pre }
        )
      ),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "xxxxxxxxxxxxXXXX" },
          { at: at.pre + 8 }
        )
      ),
      ...on(7, line(hook, at.chorus, 105)),
      ...on(
        3,
        line(hook, at.chorus, 72).map((e) => ({ ...e, note: e.note - 12 }))
      ),
      ...on(5, pattern(loops(C, 2), chop, { oct: 4, at: at.chorus, vel: 85 })),
      ...on(
        0,
        pattern(loops(C, 2), "0:1/4 2 3 4", { oct: 4, at: at.chorus, vel: 62 })
      ),
      ...on(
        1,
        pattern(loops(C, 2), "0:1/2 0^:1/2", {
          oct: 1,
          at: at.chorus,
          vel: 105,
        })
      ),
      ...on(9, drums(8, dance, { at: at.chorus })),
      ...on(9, drums(1, { crash: "X..............." }, { at: at.chorus })),
      ...on(6, drums(8, mo, { at: at.chorus })),
      ...on(3, line(verseMel, at.post, 98)),
      ...on(5, pattern(loops(V, 2), chop, { oct: 4, at: at.post, vel: 78 })),
      ...on(
        0,
        pattern(loops(V, 2), "0:1/2 2 4 2 3 2 4 1", {
          oct: 5,
          at: at.post,
          vel: 65,
        })
      ),
      ...on(
        1,
        pattern(loops(V, 2), "0:3/2 0:1/2 r:1 0:1/2 2:1/2", {
          oct: 1,
          at: at.post,
          vel: 105,
        })
      ),
      ...on(9, drums(7, trap, { at: at.post })),
      ...on(
        9,
        drums(
          1,
          { kick: "x.......", clap: "....x.x.xxxxXXXX" },
          { at: at.post + 28 }
        )
      ),
      ...on(6, drums(8, mo, { at: at.post })),
    ],
  };
}

// ---------- fantasyMeadow: valse 3/4 buồn kiểu nhạc phim giả tưởng (piano, cello, violin, hợp xướng, accordion), Rê thứ, 92 bpm, 36 ô nhịp ----------
function fantasyMeadow() {
  const intro = ["Dm", "Bb", "Gm", "A7"];
  const A = ["Dm", "Bb", "F", "C", "Dm", "Bb", "Gm", "A7"];
  const B = ["Bb", "F", "Gm", "Dm", "Bb", "F", "Gm", "A7"];
  const melA = [
    "A4:3/2 D5:1/2 E5:1/2 F5:1/2",
    "F5:2 D5:1",
    "C5:3/2 F5:1/2 A5:1",
    "G5:2 E5:1",
    "F5:3/2 E5:1/2 D5:1",
    "D5:1 Bb4:1 F5:1",
    "G5:3/2 F5:1/2 E5:1/2 D5:1/2",
    "E5:3/2 C#5:1/2 A4:1",
  ];
  const melB = [
    "D6:3/2 C6:1/2 Bb5:1",
    "A5:2 F5:1",
    "Bb5:3/2 A5:1/2 G5:1",
    "F5:2 A5:1",
    "D6:1 C6:1 Bb5:1",
    "A5:3/2 G5:1/2 F5:1",
    "G5:1 A5:1 Bb5:1",
    "A5:3",
  ];
  const prog = [...intro, ...A, ...A, ...B, ...A];
  const opt = { beatsPer: 3 };
  const s = (n) => 12 + n * 24; // đầu đoạn thứ n sau 4 ô dạo đầu
  const down = (evs) => evs.map((e) => ({ ...e, note: e.note - 12 }));
  return {
    name: "fantasyMeadow",
    bpm: 92,
    bars: 36,
    beatsPerBar: 3,
    channels: {
      0: { p: 0, v: 95, pan: 56, rev: 70, human: 6 }, // piano
      1: { p: 42, v: 100, pan: 48, rev: 75, gate: 0.98 }, // cello
      2: { p: 40, v: 100, pan: 76, rev: 80, gate: 0.98 }, // violin
      3: { p: 49, v: 70, rev: 90 }, // dây chậm
      4: { p: 52, v: 60, rev: 95 }, // hợp xướng "aah"
      5: { p: 46, v: 82, pan: 84, rev: 75 }, // harp
      6: { p: 43, v: 85, rev: 60 }, // contrabass
      7: { p: 21, v: 78, pan: 36, rev: 60 }, // accordion (valse musette Pháp)
    },
    events: [
      ...on(0, pattern(prog, "0_:1/2 2_ 0 1 2 1", { oct: 4, ...opt, vel: 66 })),
      ...on(1, down(line(melA, s(0), 92, 3))),
      ...on(2, line(melA, s(1), 90, 3)),
      ...on(
        3,
        pattern([...A, ...B, ...A], "0+1+2:3", {
          oct: 3,
          ...opt,
          at: s(1),
          vel: 50,
        })
      ),
      ...on(
        6,
        pattern([...A, ...B, ...A], "0:3", {
          oct: 2,
          ...opt,
          at: s(1),
          vel: 75,
        })
      ),
      ...on(2, line(melB, s(2), 95, 3)),
      ...on(4, pattern(B, "1+2+3:3", { oct: 4, ...opt, at: s(2), vel: 62 })),
      ...on(2, line(melA, s(3), 98, 3)),
      ...on(1, down(line(melA, s(3), 78, 3))),
      ...on(
        7,
        pattern([...B, ...A], "r:1 1+2+3:1 1+2+3:1", {
          oct: 4,
          ...opt,
          at: s(2),
          vel: 58,
        })
      ),
      ...on(
        5,
        pattern(A, "0:1/2 1 2 3 2 1", { oct: 5, ...opt, at: s(3), vel: 60 })
      ),
    ],
  };
}

// ---------- fantasyEast: nhạc cổ phong Trung Hoa (sáo địch, dương cầm, cổ tranh, đàn nhị, tỳ bà, mõ gỗ, chũm chọe),
// ngũ cung Sol, 80 bpm, 24 ô nhịp (A cổ tranh, B đàn nhị, A' sáo + tỳ bà) ----------
// Soundfont không có nhạc cụ Trung Hoa: dương cầm = Dulcimer, cổ tranh = Koto, đàn nhị = Violin + luyến + rung,
// sáo địch = Tin Whistle + láy + rung muộn, tỳ bà = Mandolin đánh vê.
function fantasyEast() {
  const A = ["G5", "E5", "C5", "D5", "G5", "E5", "C5", "G5"];
  const B = ["E5", "D5", "C5", "D5", "E5", "G5", "A5", "D5"];
  const melA = [
    "D5:1 E5:1/2 D5:1/2 B4:1 A4:1",
    "B4:3/2 D5:1/2 E5:2",
    "G5:1 E5:1/2 D5:1/2 E5:1 D5:1",
    "A4:3 r:1",
    "D5:1 E5:1/2 G5:1/2 A5:1 G5:1",
    "E5:3/2 D5:1/2 B4:2",
    "A4:1 B4:1/2 D5:1/2 E5:1 D5:1/2 B4:1/2",
    "G4:4",
  ];
  const melB = [
    "E5:2 G5:1 A5:1",
    "B5:3/2 A5:1/2 G5:1 E5:1",
    "G5:3 E5:1",
    "D5:2 E5:1 G5:1",
    "A5:1 B5:1 D6:1 B5:1",
    "A5:3/2 G5:1/2 E5:2",
    "E5:1 G5:1 A5:1 B5:1",
    "A5:4",
  ];
  const prog = [...A, ...B, ...A];
  // tỳ bà vê: mỗi nốt đánh lặp móc kép
  const tremolo = (evs) =>
    evs.flatMap((e) =>
      Array.from({ length: Math.max(1, Math.round(e.dur * 4)) }, (_, k) => ({
        ...e,
        beat: e.beat + k / 4,
        dur: 1 / 4,
      }))
    );
  const gliss = (t) => seq("D4:1/12 E4 G4 A4 B4 D5 E5 G5 A5 B5 D6 E6:1", t, 70);
  return {
    name: "fantasyEast",
    bpm: 80,
    bars: 24,
    channels: {
      0: { p: 75, bank: 24, v: 100, pan: 66, rev: 70, lateVib: 40, human: 4 }, // sáo địch (Tin Whistle)
      1: { p: 15, v: 90, pan: 46, rev: 60, human: 6 }, // dương cầm
      2: { p: 107, v: 95, pan: 54, rev: 60 }, // cổ tranh
      4: { p: 40, v: 95, pan: 76, rev: 70, slide: 1, vib: 55, gate: 0.98 }, // đàn nhị
      5: { p: 25, bank: 16, v: 80, pan: 36, rev: 50 }, // tỳ bà
      9: { p: 0, v: 75, rev: 50 },
    },
    events: [
      ...on(1, pattern(prog, "0:1/2 1 2 3 2 1 2 1", { oct: 4, vel: 70 })),
      ...on(2, pattern(prog, "0:2 1_:1 0:1", { oct: 2, vel: 88 })),
      ...on(2, gliss(0)),
      ...on(2, gliss(32)),
      ...on(2, gliss(64)),
      ...on(2, line(melA, 0, 100)),
      ...on(4, line(melB, 32)),
      ...on(0, ornament(line(melA, 64))),
      ...on(
        5,
        tremolo(line(melA, 64, 62)).map((e) => ({ ...e, note: e.note - 12 }))
      ),
      ...on(
        9,
        drums(24, { hiBlock: "x...x...x..x.x..", lowTom: "x.......o.....o." })
      ),
      ...on(9, drums(1, { china: "x..............." }, { at: 0 })),
      ...on(9, drums(1, { china: "x..............." }, { at: 32 })),
      ...on(9, drums(1, { china: "x..............." }, { at: 64 })),
    ],
  };
}

// ---------- fantasyJapan: nhạc nền thám hiểm kiểu xứ Nhật trong game nhập vai (koto trong vắt, shakuhachi nhẹ, lâu lâu một tiếng
// taiko, chuông gió), âm giai In (Mi Fa La Si Đô), 66 bpm, 20 ô nhịp (A sáo, B koto rồi sáo, đoạn kết koto) ----------
function fantasyJapan() {
  const A = ["Am", "F", "Am", "E5", "Am", "F", "E5", "E5"];
  const B = ["F", "Am", "F", "E5", "F", "Am", "E5", "Am"];
  const end = ["Am", "F", "E5", "E5"];
  const melA = [
    "E5:3 F5:1/2 E5:1/2",
    "C5:2 A4:2",
    "B4:1 C5:1 E5:2",
    "B4:4",
    "A5:2 F5:1 E5:1",
    "F5:3/2 E5:1/2 C5:2",
    "B4:1/2 C5:1/2 B4:1 A4:1 F4:1",
    "E4:4",
  ];
  const kotoB = [
    "A5:1/2 C6:1/2 B5:1 A5:1/2 F5:1/2 E5:1",
    "E5:2 r:2",
    "F5:1/2 A5:1/2 C6:1 B5:2",
    "B5:1 A5:1/2 F5:1/2 E5:2",
  ];
  const fluteB = ["C6:2 B5:1 A5:1", "E5:4", "F5:1 E5:1 C5:1 B4:1", "A4:4"];
  const prog = [...A, ...B, ...end];
  const taiko = [12, 28, 44, 60, 76].flatMap((t) => seq("A2:1", t, 100));
  return {
    name: "fantasyJapan",
    bpm: 66,
    bars: 20,
    tail: 4,
    channels: {
      0: { p: 107, v: 96, pan: 50, rev: 100, human: 6 }, // koto đệm, vang dài
      1: { p: 77, v: 100, pan: 70, rev: 95, lateVib: 40, human: 4 }, // shakuhachi
      2: { p: 107, v: 100, pan: 60, rev: 100 }, // koto giai điệu
      3: { p: 124, bank: 5, v: 70, pan: 84, rev: 100 }, // chuông gió
      4: { p: 116, v: 78, rev: 80 }, // taiko: lâu lâu một tiếng
    },
    events: [
      ...on(
        0,
        pattern(prog, "0:1/2 2 3:1 r:1/2 4:1/2 3:1", { oct: 4, vel: 62 })
      ),
      ...on(0, pattern(prog, "0_:4", { oct: 3, vel: 58 })),
      ...on(1, ornament(line(melA, 0, 85))),
      ...on(2, line(kotoB, 32, 88)),
      ...on(1, ornament(line(fluteB, 48, 86))),
      ...on(4, taiko),
      ...on(4, seq("A2:1/2 A2:1/2", 62, 85)),
      ...on(
        3,
        [0, 32, 64].flatMap((t) => seq("C5:4", t, 70))
      ),
    ],
  };
}

// ---------- synthSpace: Mi thứ, 118 bpm, 36 ô nhịp (intro 4, A, B, A', B' nghỉ trống) ----------
function synthSpace() {
  const A = ["Em", "C", "G", "D", "Em", "C", "G", "D"];
  const B = ["Am", "C", "Em", "D", "Am", "C", "Em", "D"];
  const melA = [
    "B4:1 E5:1 G5:1 F#5:1/2 E5:1/2",
    "G5:3/2 E5:1/2 C5:2",
    "D5:1 G5:1 B5:1 A5:1/2 G5:1/2",
    "F#5:3 r:1",
    "B4:1 E5:1 G5:1 B5:1",
    "C6:3/2 B5:1/2 G5:2",
    "A5:1 G5:1/2 F#5:1/2 G5:1 D5:1",
    "F#5:2 A5:2",
  ];
  const melB = [
    "E5:1/2 A5:1/2 C6:1 B5:1/2 A5:1/2 E5:1",
    "G5:3 E5:1",
    "B5:1/2 G5:1/2 E5:1 G5:1 B5:1",
    "A5:4",
    "C6:1 B5:1 A5:1 E5:1",
    "G5:3/2 A5:1/2 G5:1 E5:1",
    "E5:1 F#5:1 G5:1 B5:1",
    "D6:2 F#5:2",
  ];
  const intro = ["Em", "C", "G", "D"];
  const prog = [...intro, ...A, ...B, ...A, ...B];
  const s = { a: 16, b: 48, a2: 80, b2: 112 };
  const beat = {
    kick: "x...x...x...x...",
    clap: "....x.......x...",
    hat: "..x...x...x...x.",
    pedal: "x.x.x.x.x.x.x.x.",
  };
  return {
    name: "synthSpace",
    bpm: 118,
    bars: 36,
    channels: {
      0: { p: 89, v: 62, rev: 85, cho: 60 }, // pad ấm
      1: { p: 38, v: 105, rev: 10 }, // synth bass
      2: { p: 81, v: 88, pan: 66, rev: 60, cho: 50 }, // lead răng cưa
      3: { p: 81, bank: 1, v: 58, pan: 44, rev: 50 }, // arp răng cưa
      4: { p: 94, v: 56, rev: 90 }, // pad halo
      9: { p: 24, v: 95, rev: 25 }, // trống điện tử
    },
    events: [
      ...on(0, pattern(prog, "0+1+2:4", { oct: 3, vel: 60 })),
      ...on(3, pattern(prog, "0:1/4 1 2 3", { oct: 4, vel: 60 })),
      ...on(
        1,
        pattern(prog.slice(4), "0:1/2 0^", { oct: 2, at: s.a, vel: 100 })
      ),
      ...on(2, line(melA, s.a, 95)),
      ...on(2, line(melB, s.b, 95)),
      ...on(4, pattern(B, "0+1+2:4", { oct: 4, at: s.b, vel: 55 })),
      ...on(2, line(melA, s.a2, 100)),
      ...on(
        2,
        line(melA, s.a2, 60).map((e) => ({ ...e, note: e.note - 12 }))
      ),
      ...on(
        2,
        line(melB, s.b2, 85).map((e) => ({ ...e, note: e.note + 12 }))
      ),
      ...on(4, pattern(B, "0+1+2:4", { oct: 4, at: s.b2, vel: 65 })),
      ...on(9, drums(24, beat, { at: s.a })),
      ...on(9, drums(4, { hat: "..x...x...x...x." }, { at: s.b2 })),
      ...on(
        9,
        drums(
          3,
          { kick: "x.......x.......", hat: "..x...x...x...x." },
          { at: s.b2 + 16 }
        )
      ),
      ...on(9, drums(1, { snare: "x.x.x.x.xxxxXXXX" }, { at: s.b2 + 28 })),
      ...on(9, drums(1, { crash: "X..............." }, { at: s.a })),
      ...on(9, drums(1, { crash: "X..............." }, { at: s.a2 })),
    ],
  };
}

// ---------- result: đoạn kèn ngắn kết ca, Đô trưởng, 120 bpm, phát một lần ----------
function result() {
  return {
    name: "result",
    bpm: 120,
    bars: 3,
    tail: 2.5,
    loop: false,
    channels: {
      0: { p: 56, v: 105, pan: 70, rev: 60 }, // trumpet
      1: { p: 61, v: 95, pan: 54, rev: 60 }, // kèn đồng
      2: { p: 48, v: 85, rev: 70 }, // dàn dây
      3: { p: 47, v: 100, rev: 50 }, // timpani
      9: { p: 0, v: 95, rev: 50 },
    },
    events: [
      ...on(
        0,
        seq("G4:1/3 C5 E5 G5:1 E5:1/2 G5:3/2 A5:1/2 G5 F5 A5 G5:2 C6:4", 0, 100)
      ),
      ...on(
        1,
        pattern(["C", "F", "G"], "0+1+2:2", {
          oct: 4,
          beatsPer: 2,
          at: 2,
          vel: 85,
        })
      ),
      ...on(1, seq("C4+E4+G4+C5:4", 8, 90)),
      ...on(
        2,
        pattern(["C", "F", "G"], "0+1+2:2", {
          oct: 3,
          beatsPer: 2,
          at: 2,
          vel: 70,
        })
      ),
      ...on(2, seq("C3+G3+C4+E4:4", 8, 80)),
      ...on(3, seq("C3:1/4 C3 C3 C3 G2:1/2 G2 C3:1", 6, 95)),
      ...on(9, drums(1, { crash: "X..............." }, { at: 8 })),
      ...on(9, drums(1, { snare: "............oxXX" }, { at: 4 })),
    ],
  };
}

// ---------- jpopFast: J-pop nhanh piano dồn dập + synth, Rê trưởng, 150 bpm, 44 ô nhịp (intro, A, pre, điệp khúc, intro, A, điệp khúc) ----------
function jpopFast() {
  const riff = ["Gmaj7", "A", "F#m7", "Bm7"];
  const A = ["Bm7", "Gmaj7", "A", "F#m7", "Bm7", "Em7", "Gmaj7", "A"];
  const pre = ["Em7", "F#m7", "Gmaj7", "A"];
  const C = ["Gmaj7", "A7", "F#m7", "Bm7", "Em7", "A7", "D", "D"];
  const melA = [
    "F#5:1/2 F#5:1/4 E5:1/4 D5:1/2 E5:1/2 F#5:1/2 A5:1/2 F#5:1",
    "D5:1/2 B4:1/2 D5:1/2 E5:1/2 F#5:2",
    "E5:1/2 E5:1/4 C#5:1/4 A4:1/2 C#5:1/2 E5:1 r:1",
    "C#5:1/2 E5:1/2 F#5:1/2 A5:3/2 r:1",
    "B5:1/2 A5:1/4 F#5:1/4 A5:1/2 B5:1/2 D6:1 B5:1",
    "G5:1/2 F#5:1/2 E5:1/2 D5:1/2 E5:1 B4:1",
    "D5:1/2 E5:1/2 F#5:1/2 G5:1/2 A5:1 F#5:1",
    "E5:3 r:1",
  ];
  const melPre = [
    "B4:1/2 D5:1/2 E5:1/2 B4:1/2 D5:1/2 E5:1/2 G5:1",
    "C#5:1/2 E5:1/2 F#5:1/2 C#5:1/2 E5:1/2 F#5:1/2 A5:1",
    "D5:1/2 F#5:1/2 G5:1/2 D5:1/2 F#5:1/2 G5:1/2 B5:1",
    "C#6:2 E5:1/2 F#5:1/2 G5:1/2 A5:1/2",
  ];
  const melC = [
    "B5:1 A5:1/2 B5:1/2 r:1/2 A5:1/2 F#5:1",
    "G5:1/2 F#5:1/2 E5:1/2 F#5:1/2 r:1/2 E5:1/2 C#5:1",
    "A5:1 F#5:1/2 A5:1/2 r:1/2 C#6:1/2 B5:1",
    "D6:1/2 C#6:1/2 B5:1 F#5:2",
    "G5:1 F#5:1/2 G5:1/2 r:1/2 B5:1/2 A5:1",
    "G5:1/2 F#5:1/2 E5:1/2 G5:1/2 r:1/2 A5:1/2 C#6:1",
    "D6:1/2 C#6:1/2 A5:1/2 F#5:1/2 A5:2",
    "D6:3 r:1",
  ];
  const at = { a: 16, pre: 48, c: 64, riff2: 96, a2: 112, c2: 144 };
  const cascade = "4:1/4 3 2 1 4 3 2 1 5 4 3 2 4 3 2 1";
  const comp =
    "0+1+2:1/2 r:1/4 2:1/4 3:1/2 1+2+3:1/2 r:1/4 2:1/4 3:1/2 0+1+2:1/2 4:1/2";
  const verseBass =
    "0:1/2 0:1/4 0:1/4 r:1/2 0:1/2 2:1/2 r:1/4 0:1/4 0^:1/2 0:1/2";
  const verseDrums = {
    kick: "x.....x...x.....",
    snare: "....x.......x...",
    hat: "x.x.x.x.x.x.x.x.",
  };
  const chorusDrums = {
    kick: "x.....x.x.....x.",
    snare: "....x.......x...",
    hat: "xoxoxoxoxoxoxoxo",
  };
  const verse = (t) => [
    ...on(2, line(melA, t, 95)),
    ...on(0, pattern(A, comp, { oct: 4, at: t, vel: 70 })),
    ...on(1, pattern(A, verseBass, { oct: 2, at: t, vel: 95 })),
    ...on(9, drums(8, verseDrums, { at: t })),
  ];
  const chorus = (t) => [
    ...on(2, line(melC, t, 100)),
    ...on(
      5,
      line(melC, t, 62).map((e) => ({ ...e, note: e.note + 12 }))
    ),
    ...on(0, pattern(C, "0+1+2+3:1/2", { oct: 4, at: t, vel: 72 })),
    ...on(4, pattern(C, "0+1+2:4", { oct: 4, at: t, vel: 58 })),
    ...on(1, pattern(C, "0:1/2 0^:1/2", { oct: 2, at: t, vel: 98 })),
    ...on(9, drums(8, chorusDrums, { at: t })),
    ...on(9, drums(1, { crash: "X..............." }, { at: t })),
  ];
  const intro = (t) => [
    ...on(0, pattern(riff, cascade, { oct: 4, at: t, vel: 78 })),
    ...on(
      1,
      pattern(riff, "0:1 r:1/2 0:1/2 r:1 0:1", { oct: 2, at: t, vel: 90 })
    ),
    ...on(9, drums(3, { hat: "x.x.x.x.x.x.x.x." }, { at: t })),
    ...on(9, drums(1, { snare: "x.x.x.x.xxxxXXXX" }, { at: t + 12 })),
  ];
  return {
    name: "jpopFast",
    bpm: 150,
    bars: 44,
    channels: {
      0: { p: 0, v: 100, pan: 56, rev: 45, human: 4 }, // piano
      1: { p: 33, v: 100, rev: 15 }, // bass ngón
      2: { p: 40, v: 96, pan: 70, rev: 55, gate: 0.95 }, // violin (thay giọng hát)
      4: { p: 48, v: 72, rev: 70 }, // dàn dây nhanh
      5: { p: 9, v: 78, pan: 84, rev: 60 }, // glockenspiel lấp lánh
      9: { p: 16, v: 95, rev: 20 }, // trống Power
    },
    events: [
      ...intro(0),
      ...verse(at.a),
      ...on(2, line(melPre, at.pre, 95)),
      ...on(0, pattern(pre, "0+1+2+3:1/2", { oct: 4, at: at.pre, vel: 68 })),
      ...on(4, pattern(pre, "0+1+2:4", { oct: 4, at: at.pre, vel: 55 })),
      ...on(1, pattern(pre, "0:1/2", { oct: 2, at: at.pre, vel: 92 })),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "x...x...x...x..." },
          { at: at.pre }
        )
      ),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "x.x.x.x.xxxxXXXX" },
          { at: at.pre + 8 }
        )
      ),
      ...chorus(at.c),
      ...intro(at.riff2),
      ...verse(at.a2),
      ...chorus(at.c2),
    ],
  };
}

// ---------- jpopGroove: J-pop soul/funk (piano, clavinet, bass slap, kèn), Đô trưởng, 100 bpm, 32 ô nhịp (A B A B) ----------
function jpopGroove() {
  const A = ["Dm9", "G9", "Cmaj9", "Am9", "Dm9", "G9", "Em7", "A7"];
  const B = ["Fmaj9", "Em7", "Dm9", "Cmaj9", "Fmaj9", "Em7", "Dm9", "G9"];
  const melA = [
    "r:1/2 A4:1/2 C5:1/2 D5:1/2 F5:1 E5:1",
    "D5:1/2 B4:1/2 A4:1 r:1/2 F5:1/2 E5:1",
    "E5:3/2 D5:1/2 B4:1/2 G4:1/2 B4:1",
    "C5:2 r:1/2 E5:1/2 G5:1",
    "A5:1/2 G5:1/2 F5:1/2 E5:1/2 F5:1 A5:1",
    "G5:1/2 F5:1/2 D5:1 B4:1/2 D5:1/2 F5:1",
    "E5:1 G5:1/2 B5:1/2 A5:1 G5:1",
    "C#5:2 E5:1 G5:1",
  ];
  const melB = [
    "C6:1 A5:1/2 G5:1/2 A5:1/2 C6:1/2 E5:1",
    "D5:1/2 E5:1/2 G5:1 B5:3/2 r:1/2",
    "A5:1/2 F5:1/2 D5:1/2 F5:1/2 A5:1 C6:1",
    "B5:2 G5:1 E5:1",
    "F5:1/2 G5:1/2 A5:1/2 C6:1/2 E6:1 D6:1",
    "B5:1/2 G5:1/2 E5:1 D5:1 E5:1",
    "F5:1 A5:1 G5:1/2 F5:1/2 E5:1",
    "D5:1/2 F5:1/2 A5:1/2 B5:1/2 D6:2",
  ];
  const prog = [...A, ...B, ...A, ...B];
  return {
    name: "jpopGroove",
    bpm: 100,
    bars: 32,
    channels: {
      0: { p: 0, v: 95, pan: 52, rev: 40, swing: 0.35, human: 6 }, // piano
      1: { p: 36, v: 100, rev: 10, swing: 0.35, human: 4 }, // bass slap
      2: { p: 7, v: 72, pan: 82, rev: 20, swing: 0.35, gate: 0.5 }, // clavinet
      3: { p: 65, v: 95, pan: 66, rev: 50, human: 4 }, // sax alto (thay giọng hát)
      4: { p: 61, v: 92, pan: 44, rev: 45, swing: 0.35 }, // kèn đồng
      9: { p: 0, v: 90, rev: 20, swing: 0.35, human: 8 },
    },
    events: [
      ...on(
        0,
        pattern(
          prog,
          "0+1+2+3:1/2 r:1 0+1+2+3:1/4 r:1/4 r:1 1+2+3+4:1/2 r:1/2",
          { oct: 3, vel: 72 }
        )
      ),
      ...on(
        1,
        pattern(
          prog,
          "0:1/2 r:1/4 0:1/4 0^:1/4 r:1/4 0:1/2 r:1/2 2:1/4 0^:1/4 r:1/2 0:1/2",
          { oct: 2, vel: 98 }
        )
      ),
      ...on(
        2,
        pattern(prog, "r:1/4 2:1/4 r:1/4 2:1/4 1:1/4 r:1/4 2:1/4 r:1/4", {
          oct: 4,
          vel: 70,
        })
      ),
      ...on(3, line(melA, 0, 88)),
      ...on(3, line(melB, 32, 95)),
      ...on(4, line(melA, 64, 95)),
      ...on(
        4,
        line(melA, 64, 70).map((e) => ({ ...e, note: e.note - 12 }))
      ),
      ...on(3, line(melB, 96, 100)),
      ...on(
        4,
        pattern(B, "r:3 1+2+3:1/2 1+2+3:1/2", { oct: 4, at: 96, vel: 88 })
      ),
      ...on(
        9,
        drums(32, {
          kick: "x..x......x.....",
          snare: "....x.......x...",
          rim: "..o......o....o.",
          hat: "xoxoxoxoxoxoxoxo",
        })
      ),
      ...on(9, drums(1, { crash: "X..............." }, { at: 64 })),
    ],
  };
}

// ---------- jpopBallad: ballad J-pop piano + violin (vòng hợp âm "đường hoàng gia"), Sol trưởng, 84 bpm, 28 ô nhịp ----------
function jpopBallad() {
  const royal = ["Cmaj7", "D7", "Bm7", "Em7"];
  const V = ["Em", "C", "G", "D", "Em", "C", "D", "D"];
  const C = ["Cmaj7", "D7", "Bm7", "Em7", "Am7", "D7", "G", "G"];
  const melV = [
    "B4:1/2 B4:1/2 A4:1/2 G4:1/2 A4:1 B4:1",
    "E5:1 D5:1/2 C5:1/2 B4:1 G4:1",
    "D5:3/2 B4:1/2 G4:1 B4:1",
    "A4:3 r:1",
    "B4:1/2 D5:1/2 E5:1/2 G5:1/2 F#5:1 E5:1",
    "E5:1 G5:1/2 E5:1/2 D5:1 C5:1",
    "D5:1/2 E5:1/2 F#5:1/2 A5:1/2 F#5:1 D5:1",
    "A5:2 F#5:1/2 G5:1/2 A5:1",
  ];
  const melC = [
    "G5:1 E5:1/2 G5:1/2 B5:1 A5:1",
    "A5:1/2 F#5:1/2 D5:1 C6:1 B5:1",
    "B5:3/2 A5:1/2 F#5:1 D5:1",
    "G5:1/2 F#5:1/2 E5:1 B4:2",
    "C5:1 E5:1/2 G5:1/2 C6:1 B5:1",
    "A5:1/2 B5:1/2 C6:1/2 B5:1/2 A5:1 F#5:1",
    "G5:1/2 A5:1/2 B5:1 D6:1 B5:1",
    "G5:4",
  ];
  const prog = [...royal, ...V, ...C, ...C];
  const down = (evs) => evs.map((e) => ({ ...e, note: e.note - 12 }));
  const ballad = {
    kick: "x.......x.x.....",
    snare: "....x.......x...",
    hat: "x.x.x.x.x.x.x.x.",
  };
  return {
    name: "jpopBallad",
    bpm: 84,
    bars: 28,
    channels: {
      0: { p: 0, v: 92, pan: 56, rev: 65, human: 6 }, // piano đệm
      1: { p: 0, v: 100, pan: 62, rev: 65, human: 4 }, // piano giai điệu
      2: { p: 40, v: 100, pan: 74, rev: 80, gate: 0.98 }, // violin
      3: { p: 42, v: 90, pan: 46, rev: 75, gate: 0.98 }, // cello
      4: { p: 49, v: 70, rev: 90 }, // dây chậm
      5: { p: 52, v: 55, rev: 95 }, // hợp xướng
      6: { p: 33, v: 88, rev: 25 }, // bass
      9: { p: 0, v: 80, rev: 35, human: 6 },
    },
    events: [
      ...on(0, pattern(prog, "0_:1/2 2_ 0 1 2 1 0 2_", { oct: 4, vel: 62 })),
      ...on(1, line(melV, 16, 92)),
      ...on(
        6,
        pattern(prog.slice(4), "0:2 0:1 2_:1", { oct: 2, at: 16, vel: 80 })
      ),
      ...on(2, line(melC, 48, 95)),
      ...on(3, down(line(melC, 48, 75))),
      ...on(4, pattern([...C, ...C], "0+1+2:4", { oct: 3, at: 48, vel: 52 })),
      ...on(2, line(melC, 80, 102)),
      ...on(
        1,
        line(melC, 80, 70).map((e) => ({ ...e, note: e.note + 12 }))
      ),
      ...on(5, pattern(C, "1+2+3:4", { oct: 4, at: 80, vel: 58 })),
      ...on(9, drums(15, ballad, { at: 48 })),
      ...on(
        9,
        drums(1, { kick: "x.......", snare: "....o.x.xxxxXXXX" }, { at: 108 })
      ),
      ...on(9, drums(1, { crash: "X..............." }, { at: 48 })),
      ...on(9, drums(1, { crash: "X..............." }, { at: 80 })),
    ],
  };
}

// ---------- vpopEdm: V-pop EDM (hook đàn tranh, sáo trúc, đàn bầu; drop synth), ngũ cung La, 128 bpm, 40 ô nhịp
// (intro 8, build 8, drop 8, break 8, drop 8) ----------
function vpopEdm() {
  const P = ["Am", "F", "C", "G"];
  const two = [...P, ...P];
  const hook = [
    "A5:1/2 C6:1/2 A5:1/4 G5:1/4 E5:1/2 G5:1/2 A5:1/2 r:1/2 E5:1/2",
    "C6:1/2 A5:1/2 G5:1/2 A5:1/2 C6:1 D6:1",
    "E6:1/2 D6:1/2 C6:1/2 A5:1/2 G5:1 E5:1",
    "D5:1/2 E5:1/2 G5:1 r:1/2 A5:1/2 G5:1",
    "A5:1/2 C6:1/2 A5:1/4 G5:1/4 E5:1/2 G5:1/2 A5:1/2 r:1/2 E5:1/2",
    "C6:1/2 A5:1/2 G5:1/2 A5:1/2 C6:1 D6:1",
    "E6:1/2 D6:1/2 C6:1/2 D6:1/2 E6:1 G6:1",
    "D6:2 r:2",
  ];
  const sao = [
    "E5:2 D5:1 C5:1",
    "A4:2 C5:2",
    "G4:1 A4:1 C5:1 D5:1",
    "D5:4",
    "E5:1 G5:1 A5:2",
    "G5:1 E5:1 D5:1 C5:1",
    "D5:1 E5:1 G5:1 E5:1",
    "D5:4",
  ];
  const at = { build: 32, drop: 64, brk: 96, drop2: 128 };
  const drop = (t) => [
    ...on(2, line(hook, t, 100)),
    ...on(
      0,
      line(hook, t, 60).map((e) => ({ ...e, note: e.note - 12 }))
    ),
    ...on(4, pattern(two, "r:1/4 0+1+2+3:3/4", { oct: 4, at: t, vel: 80 })),
    ...on(1, pattern(two, "r:1/2 0:1/2", { oct: 2, at: t, vel: 100 })),
    ...on(
      9,
      drums(
        8,
        {
          kick: "x...x...x...x...",
          clap: "....x.......x...",
          open: "..x...x...x...x.",
          hat: "oooooooooooooooo",
        },
        { at: t }
      )
    ),
    ...on(9, drums(1, { crash: "X..............." }, { at: t })),
  ];
  return {
    name: "vpopEdm",
    bpm: 128,
    bars: 40,
    channels: {
      0: { p: 107, v: 92, pan: 44, rev: 60, human: 4 }, // đàn tranh
      1: { p: 38, bank: 1, v: 105, rev: 10 }, // synth bass
      2: { p: 81, bank: 12, v: 84, pan: 66, rev: 45, cho: 40 }, // lead synth răng cưa
      3: { p: 75, bank: 24, v: 98, pan: 70, rev: 70, lateVib: 40 }, // sáo trúc (Tin Whistle)
      4: { p: 100, bank: 11, v: 82, rev: 50 }, // supersaw
      5: { p: 89, v: 54, rev: 85 }, // pad
      6: {
        p: 26,
        bank: 8,
        v: 95,
        pan: 58,
        rev: 75,
        slide: 2,
        vib: 70,
        gate: 0.98,
      }, // đàn bầu
      9: { p: 26, v: 100, rev: 20 }, // trống Dance
    },
    events: [
      ...on(0, pattern(two, "0:1/2 2 3 4 3 2 1 2", { oct: 4, vel: 72 })),
      ...on(5, pattern(two, "0+1+2:4", { oct: 4, vel: 50 })),
      ...on(3, ornament(line(sao, at.build, 95))),
      ...on(0, pattern(two, "0:1/4 1 2 3", { oct: 4, at: at.build, vel: 62 })),
      ...on(5, pattern(two, "0+1+2:4", { oct: 4, at: at.build, vel: 58 })),
      ...on(1, pattern(two, "0:1", { oct: 2, at: at.build, vel: 90 })),
      ...on(9, drums(4, { kick: "x...x...x...x..." }, { at: at.build })),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "x.x.x.x.x.x.x.x." },
          { at: at.build + 16 }
        )
      ),
      ...on(
        9,
        drums(
          2,
          { kick: "x...x...x...x...", snare: "xxxxxxxxxxxxXXXX" },
          { at: at.build + 24 }
        )
      ),
      ...drop(at.drop),
      ...on(6, line(sao, at.brk, 95)),
      ...on(
        0,
        pattern(two, "0:1/2 2 3 4 3 2 1 2", { oct: 4, at: at.brk, vel: 70 })
      ),
      ...on(5, pattern(two, "0+1+2:4", { oct: 4, at: at.brk, vel: 55 })),
      ...on(9, drums(6, { hat: "..x...x...x...x." }, { at: at.brk })),
      ...on(9, drums(2, { snare: "x.x.x.x.xxxxXXXX" }, { at: at.brk + 24 })),
      ...drop(at.drop2),
    ],
  };
}

// ---------- vpopBolero: bolero / nhạc vàng (guitar phím lõm luyến láy, guitar đệm bolero, trống Latin conga-bongo), La thứ,
// 72 bpm, 20 ô nhịp (dạo 4, A 8, B 8) ----------
function vpopBolero() {
  const intro = ["Dm", "Am", "E7", "Am"];
  const A = ["Am", "Dm", "G", "C", "F", "Dm", "E7", "Am"];
  const B = ["Dm", "G", "C", "Am", "Dm", "Am", "E7", "Am"];
  const melIntro = [
    "D5:1/2 E5:1/2 F5:1 E5:1 D5:1",
    "C5:1 B4:1/2 A4:1/2 C5:2",
    "B4:1 G#4:1 B4:1 D5:1",
    "A4:4",
  ];
  const melA = [
    "E5:3/2 D5:1/2 C5:1 B4:1",
    "A4:2 D5:1 F5:1",
    "G5:3/2 F5:1/2 D5:1 B4:1",
    "C5:3 E5:1",
    "F5:3/2 E5:1/2 C5:1 A4:1",
    "D5:1 F5:1 A5:1 G5:1",
    "G#5:3/2 F5:1/2 E5:1 D5:1",
    "C5:1/2 B4:1/2 A4:3",
  ];
  const melB = [
    "F5:1 A5:1 D6:2",
    "D6:3/2 C6:1/2 B5:1 G5:1",
    "E5:1 G5:1 C6:2",
    "C6:3/2 B5:1/2 A5:2",
    "A5:1 F5:1 D5:1 F5:1",
    "E5:2 C5:1 A4:1",
    "B4:1 D5:1 G#5:1 B5:1",
    "A5:4",
  ];
  const prog = [...intro, ...A, ...B];
  return {
    name: "vpopBolero",
    bpm: 72,
    bars: 20,
    channels: {
      0: {
        p: 26,
        bank: 8,
        v: 100,
        pan: 64,
        rev: 70,
        slide: 1,
        vib: 60,
        gate: 0.97,
      }, // guitar phím lõm
      1: { p: 24, v: 90, pan: 46, rev: 50, human: 6 }, // guitar đệm
      2: { p: 32, v: 95, rev: 30 }, // bass
      3: { p: 49, v: 62, rev: 85 }, // dây chậm
      9: { p: 0, v: 85, rev: 35, human: 6 },
    },
    events: [
      ...on(0, line(melIntro, 0, 92)),
      ...on(0, line(melA, 16, 95)),
      ...on(0, line(melB, 48, 98)),
      ...on(
        1,
        pattern(prog, "0_:1 0+1+2:1/2 0+1+2:1/2 2_:1 0+1+2:1/2 0+1+2:1/2", {
          oct: 4,
          vel: 70,
        })
      ),
      ...on(2, pattern(prog, "0:3/2 0:1/2 2_:2", { oct: 2, vel: 88 })),
      ...on(3, pattern(B, "0+1+2:4", { oct: 4, at: 48, vel: 48 })),
      ...on(
        9,
        drums(20, {
          kick: "x.......x.......",
          loConga: "x.......x.x.....",
          muteConga: "....x.......x...",
          hiBongo: "..x...x...x...x.",
          shaker: "xoxoxoxoxoxoxoxo",
        })
      ),
    ],
  };
}

// ---------- vpopChill: V-pop chill pha bossa nova Brazil (guitar nylon, Rhodes) với đàn bầu, đàn tranh,
// ngũ cung Rê, 92 bpm, 28 ô nhịp (dạo 4, A guitar, B đàn bầu, A' đàn tranh) ----------
function vpopChill() {
  const intro = ["Dmaj7", "Bm7", "Em7", "A7"];
  const A = ["Dmaj7", "Bm7", "Em7", "A7", "Gmaj7", "F#m7", "Em7", "A7"];
  const B = ["Gmaj7", "A7", "F#m7", "Bm7", "Em7", "A7", "Dmaj7", "Dmaj7"];
  const melA = [
    "F#5:3/2 E5:1/2 D5:1 A4:1",
    "B4:2 D5:1 E5:1",
    "E5:3/2 F#5:1/2 E5:1 B4:1",
    "A4:3 r:1",
    "B4:1/2 D5:1/2 E5:1 F#5:1 A5:1",
    "A5:3/2 F#5:1/2 E5:2",
    "D5:1 E5:1 F#5:1/2 E5:1/2 D5:1",
    "E5:4",
  ];
  const melB = [
    "D5:1 B4:1 D5:1 E5:1",
    "E5:3/2 F#5:1/2 A5:2",
    "A5:1 F#5:1 E5:1 F#5:1",
    "D5:3 r:1",
    "B4:1/2 D5:1/2 E5:1 G5:2",
    "F#5:1 E5:1 C#5:1 A4:1",
    "D5:2 F#5:1 A5:1",
    "F#5:4",
  ];
  const prog = [...intro, ...A, ...B, ...A];
  return {
    name: "vpopChill",
    bpm: 92,
    bars: 28,
    channels: {
      0: { p: 24, v: 92, pan: 44, rev: 50, human: 6 }, // guitar nylon bossa
      1: { p: 4, v: 78, pan: 60, rev: 60 }, // Rhodes
      6: { p: 24, v: 100, pan: 68, rev: 55, human: 4 }, // guitar nylon dẫn
      3: {
        p: 26,
        bank: 8,
        v: 92,
        pan: 66,
        rev: 75,
        slide: 2,
        vib: 70,
        gate: 0.98,
      }, // đàn bầu
      4: { p: 107, v: 82, pan: 34, rev: 65 }, // đàn tranh
      5: { p: 32, v: 92, rev: 25 }, // bass
      9: { p: 40, v: 80, rev: 30, human: 8 }, // trống brush
    },
    events: [
      ...on(
        0,
        pattern(
          prog,
          "0+1+2+3:1/2 r:1/4 0+1+2+3:1/4 r:1/2 0+1+2+3:1/2 r:1/4 0+1+2+3:1/4 r:1/2 0+1+2+3:1/2 r:1/2",
          { oct: 4, vel: 64 }
        )
      ),
      ...on(0, pattern(prog, "0_:1 r:1 2_:1 r:1", { oct: 3, vel: 70 })),
      ...on(
        1,
        pattern(prog.slice(4), "0+1+2+3:4", { oct: 3, at: 16, vel: 48 })
      ),
      ...on(
        5,
        pattern(prog.slice(4), "0:3/2 2_:1/2 0:3/2 2_:1/2", {
          oct: 2,
          at: 16,
          vel: 85,
        })
      ),
      ...on(6, line(melA, 16, 98)),
      ...on(3, line(melB, 48, 95)),
      ...on(4, line(melA, 80, 100)),
      ...on(
        9,
        drums(
          24,
          {
            kick: "x.....x.x.....x.",
            rim: "x..x..x...x.x...",
            shaker: "xoxoxoxoxoxoxoxo",
          },
          { at: 16 }
        )
      ),
    ],
  };
}

export const SONGS = [
  splash(),
  lofi(),
  vpop(),
  fantasyMeadow(),
  fantasyEast(),
  fantasyJapan(),
  synthSpace(),
  result(),
  jpopFast(),
  jpopGroove(),
  jpopBallad(),
  vpopEdm(),
  vpopBolero(),
  vpopChill(),
];
