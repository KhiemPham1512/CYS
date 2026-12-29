import { beforeEach, describe, expect, it, vi } from "vitest";

type Source = {
  loop: boolean;
  onended?: () => void;
  buffer: unknown;
  connect: () => void;
  start: () => void;
  stop: () => void;
};
const sources: Source[] = [];
const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});

vi.mock("react-native", () => ({ AppState: { addEventListener: vi.fn() } }));
vi.mock("../../../assets/brew/music", () => ({ MUSIC: {} }));
vi.mock("react-native-audio-api", () => ({
  AudioContext: class {
    currentTime = 0;
    destination = {};
    createGain() {
      return { gain: param(), connect: vi.fn() };
    }
    createBufferSource() {
      const src: Source = {
        loop: false,
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      sources.push(src);
      return src;
    }
    decodeAudioData() {
      return Promise.resolve({
        numberOfChannels: 1,
        sampleRate: 8000,
        getChannelData: () => new Float32Array([1, 1]),
      });
    }
  },
}));

import { playMusic, setAudioSettings, stopMusic } from "./index";

const started = (n: number) =>
  vi.waitFor(() => expect(sources).toHaveLength(n));

describe("playMusic", () => {
  beforeEach(() => {
    stopMusic();
    sources.length = 0;
  });

  it("không có onEnd thì bài lặp mãi", async () => {
    playMusic("lofi");
    await started(1);
    expect(sources[0]!.loop).toBe(true);
  });

  it("có onEnd thì phát một lượt, hết bài mới gọi", async () => {
    const onEnd = vi.fn();
    playMusic("vpop", onEnd);
    await started(1);
    expect(sources[0]!.loop).toBe(false);
    sources[0]!.onended!();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("trùng bài đang phát nhưng khác kiểu lặp thì phát lại đúng kiểu", async () => {
    playMusic("lofi");
    await started(1);
    playMusic("lofi", vi.fn());
    await started(2);
    expect(sources[1]!.loop).toBe(false);
    playMusic("lofi");
    await started(3);
    expect(sources[2]!.loop).toBe(true);
  });

  it("tắt rồi bật lại nhạc thì vẫn hết bài mới đổi", async () => {
    const onEnd = vi.fn();
    playMusic("vpop", onEnd);
    await started(1);
    setAudioSettings({ music: false, sfx: true, volume: 1 });
    setAudioSettings({ music: true, sfx: true, volume: 1 });
    await started(2);
    expect(sources[1]!.loop).toBe(false);
    sources[1]!.onended!();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("bài đã bị thay hoặc tắt thì kết thúc không gọi onEnd", async () => {
    const onEnd = vi.fn();
    playMusic("lofi", onEnd);
    await started(1);
    playMusic("result");
    await started(2);
    sources[0]!.onended!();
    stopMusic();
    sources[1]!.onended!();
    expect(onEnd).not.toHaveBeenCalled();
  });
});
