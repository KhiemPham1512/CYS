// API âm thanh của game. Bản giữ chỗ (không phát gì); phiên G9 thay phần thân, giữ nguyên tên và kiểu.
import type { MusicTrack, SfxName } from "../engine/types";

export type AudioSettings = { music: boolean; sfx: boolean; volume: number }; // volume 0..1

export function unlockAudio(): void {} // gọi trong lần chạm đầu (web chặn tự phát âm thanh)
export function playSfx(_name: SfxName): void {}
export function playMusic(_track: MusicTrack): void {}
export function stopMusic(): void {}
export function setAudioSettings(_s: AudioSettings): void {}
