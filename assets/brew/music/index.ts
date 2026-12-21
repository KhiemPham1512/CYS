// Nhạc nền game, sinh bởi scripts/music/render.mjs (không sửa tay mp3; sửa scripts/music/songs.mjs rồi chạy lại).
// Mọi bài lặp liền mạch, trừ "result" (đoạn kết ca, phát một lần). Độ to ~ -16,5 LUFS.
import type { MusicTrack } from "../../../src/brew/engine/types";

export const MUSIC: Record<MusicTrack, number> = {
  splash: require("./splash.mp3"),
  lofi: require("./lofi.mp3"),
  vpop: require("./vpop.mp3"),
  fantasyMeadow: require("./fantasyMeadow.mp3"),
  fantasyEast: require("./fantasyEast.mp3"),
  fantasyJapan: require("./fantasyJapan.mp3"),
  synthSpace: require("./synthSpace.mp3"),
  result: require("./result.mp3"),
  jpopFast: require("./jpopFast.mp3"),
  jpopGroove: require("./jpopGroove.mp3"),
  jpopBallad: require("./jpopBallad.mp3"),
  vpopEdm: require("./vpopEdm.mp3"),
  vpopBolero: require("./vpopBolero.mp3"),
  vpopChill: require("./vpopChill.mp3"),
};
