// API âm thanh của game: một AudioContext (react-native-audio-api; web dùng Web Audio của trình duyệt).
// Mọi lỗi âm thanh bị nuốt + console.warn: âm thanh hỏng không được làm vỡ game.
import { AppState } from "react-native";
import {
  AudioContext,
  type AudioBuffer,
  type AudioBufferSourceNode,
  type GainNode,
} from "react-native-audio-api";
import type { MusicTrack, SfxName } from "../engine/types";
import { MUSIC } from "../../../assets/brew/music";
import { loopBounds } from "./loop";
import { SFX_PRESETS } from "./presets";
import { zzfxSamples } from "./zzfx";

export type AudioSettings = { music: boolean; sfx: boolean; volume: number }; // volume 0..1

const FADE = 0.8; // giây, chuyển bài
const MUSIC_LEVEL = 0.5; // nhạc nhỏ hơn hiệu ứng
const ONCE: MusicTrack = "result";

type Engine = {
  ctx: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
};
type Playing = {
  track: MusicTrack;
  src: AudioBufferSourceNode;
  gain: GainNode;
  loops: boolean;
};

let engine: Engine | null | undefined; // null = máy không tạo được AudioContext
let unlocked = false;
let settings: AudioSettings = { music: true, sfx: true, volume: 0.8 };
let wanted: MusicTrack | null = null; // bài game muốn phát (giữ cả khi nhạc đang tắt)
let playing: Playing | null = null;
let onTrackEnd: (() => void) | undefined;
let loadSeq = 0;
const sfxBuffers = new Map<SfxName, AudioBuffer>();

function warn(what: string, e: unknown) {
  console.warn(`[brew audio] ${what}:`, e);
}

function getEngine(): Engine | null {
  if (engine !== undefined) return engine;
  try {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = settings.volume;
    master.connect(ctx.destination);
    const sfx = ctx.createGain();
    sfx.connect(master);
    const music = ctx.createGain();
    music.gain.value = MUSIC_LEVEL;
    music.connect(master);
    engine = { ctx, master, sfx, music };
    AppState.addEventListener("change", (s) => {
      if (s === "active") {
        if (unlocked) ctx.resume().catch((e) => warn("resume", e));
      } else if (s === "background") {
        ctx.suspend().catch((e) => warn("suspend", e));
      }
    });
  } catch (e) {
    warn("tạo AudioContext", e);
    engine = null;
  }
  return engine;
}

// Gọi trong lần chạm đầu (web chặn tự phát âm thanh tới khi người dùng chạm).
export function unlockAudio(): void {
  const en = getEngine();
  if (!en) return;
  unlocked = true;
  en.ctx.resume().catch((e) => warn("unlock", e));
}

export function playSfx(name: SfxName): void {
  if (!settings.sfx) return;
  const en = getEngine();
  if (!en) return;
  try {
    let buf = sfxBuffers.get(name);
    if (!buf) {
      const data = zzfxSamples(SFX_PRESETS[name], en.ctx.sampleRate);
      buf = en.ctx.createBuffer(1, data.length, en.ctx.sampleRate);
      buf.copyToChannel(data, 0);
      sfxBuffers.set(name, buf);
    }
    const src = en.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(en.sfx);
    src.start();
  } catch (e) {
    warn(`sfx ${name}`, e);
  }
}

function fadeOut(en: Engine, p: Playing) {
  try {
    const t = en.ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + FADE);
    p.src.stop(t + FADE);
  } catch (e) {
    warn("fade out", e);
  }
}

// shortcut: giải mã cả bài vào RAM (~30 MB/bài 90 s stereo), chỉ giữ bài đang phát; máy yếu hết bộ nhớ thì chuyển sang phát luồng.
async function startTrack(track: MusicTrack) {
  const en = getEngine();
  if (!en) return;
  const seq = ++loadSeq;
  try {
    // Web: require mp3 trả URL chuỗi; native: số asset (thư viện tự tìm file).
    const buf = await en.ctx.decodeAudioData(MUSIC[track]);
    if (seq !== loadSeq || wanted !== track || !settings.music) return; // đã đổi ý trong lúc tải
    if (playing) fadeOut(en, playing);
    const gain = en.ctx.createGain();
    const t = en.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + FADE);
    gain.connect(en.music);
    const src = en.ctx.createBufferSource();
    src.buffer = buf;
    const loops = track !== ONCE && !onTrackEnd;
    if (loops) {
      const ch = Array.from({ length: buf.numberOfChannels }, (_, i) =>
        buf.getChannelData(i)
      );
      const { start, end } = loopBounds(ch, buf.sampleRate);
      src.loop = true;
      src.loopStart = start;
      src.loopEnd = end;
    } else {
      src.onended = () => {
        if (playing?.src !== src) return;
        playing = null;
        onTrackEnd?.();
      };
    }
    src.connect(gain);
    src.start();
    playing = { track, src, gain, loops };
  } catch (e) {
    warn(`nhạc ${track}`, e);
  }
}

export function playMusic(track: MusicTrack, onEnd?: () => void): void {
  wanted = track;
  onTrackEnd = onEnd;
  const same = playing?.track === track && playing.loops === !onEnd;
  if (!settings.music || (same && track !== ONCE)) return;
  void startTrack(track);
}

function silenceMusic() {
  loadSeq++; // hủy bài đang tải dở
  const en = engine;
  if (en && playing) fadeOut(en, playing);
  playing = null;
}

export function stopMusic(): void {
  wanted = null;
  silenceMusic();
}

export function setAudioSettings(s: AudioSettings): void {
  const prev = settings;
  settings = { ...s, volume: Math.min(1, Math.max(0, s.volume)) };
  const en = engine;
  if (en) {
    try {
      en.master.gain.setValueAtTime(settings.volume, en.ctx.currentTime);
    } catch (e) {
      warn("âm lượng", e);
    }
  }
  if (prev.music && !settings.music) silenceMusic();
  else if (!prev.music && settings.music && wanted)
    playMusic(wanted, onTrackEnd);
}
