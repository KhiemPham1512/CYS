// Cửa vào game Pha Lẹ Kẻo Trễ: màn chờ → chọn độ khó → một ca (PlayScreen) → kết quả.
// Dữ liệu tải một lần lúc mở: Công thức (dùng chung) + vị trí khay của Chi nhánh. Cài đặt, kỷ lục lưu trên máy.
import { useCallback, useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import {
  loadRecipes,
  loadToppingLayout,
  saveToppingLayout,
} from "../recipes/api";
import type { IngredientId } from "../recipes/ingredients";
import type { Recipe, ToppingDose } from "../recipes/types";
import { useTheme } from "../theme/ThemeContext";
import { playMusic, setAudioSettings, stopMusic } from "./audio";
import type {
  Difficulty,
  GameSetup,
  MusicTrack,
  ShiftResult,
} from "./engine/types";
import { setVibrateEnabled, vibrate } from "./feedback";
import { PlayScreen } from "./play/PlayScreen";
import { Help } from "./shell/Help";
import { Menu, type DataState } from "./shell/Menu";
import { Result } from "./shell/Result";
import { Settings } from "./shell/Settings";
import { buildSetup, pickTrack } from "./shell/setup";
import { Splash } from "./shell/Splash";
import {
  DEFAULT_PREFS,
  addResult,
  loadPrefs,
  savePrefs,
  type BrewPrefs,
  type BrewSettings,
} from "./storage";

export type BrewData = {
  recipes: Recipe[];
  toppingDoses: ToppingDose[];
  layout: IngredientId[];
};

async function loadBrewData(branchId: string): Promise<BrewData> {
  const [{ recipes, toppingDoses }, layout] = await Promise.all([
    loadRecipes(),
    loadToppingLayout(branchId),
  ]);
  return { recipes, toppingDoses, layout };
}

type Phase =
  | { at: "splash" | "menu" | "settings" | "help" }
  | { at: "play"; setup: GameSetup }
  | { at: "result"; result: ShiftResult; isRecord: boolean };

const applySettings = (s: BrewSettings) => {
  setAudioSettings({ music: s.music, sfx: s.sfx, volume: s.volume });
  setVibrateEnabled(s.vibrate);
};

let lastTrack: MusicTrack | null = null;
const playRandomMusic = () => {
  lastTrack = pickTrack(lastTrack);
  playMusic(lastTrack);
};
const playShiftMusic = () => {
  lastTrack = pickTrack(lastTrack);
  playMusic(lastTrack, playShiftMusic);
};

export function BrewScreen({
  branchId,
  isAdmin,
  onOpenRecipes,
  onPlaying,
  load = loadBrewData,
  saveLayout = saveToppingLayout,
}: {
  branchId: string;
  isAdmin: boolean;
  onOpenRecipes?: () => void; // mở Sổ công thức (App nối)
  onPlaying?: (on: boolean) => void; // đang trong ca: App ẩn tiêu đề + thanh tab để khỏi bấm nhầm, rộng chỗ
  load?: (branchId: string) => Promise<BrewData>; // bản xem thử truyền dữ liệu hư cấu
  saveLayout?: (branchId: string, layout: IngredientId[]) => Promise<void>;
}) {
  const { palette } = useTheme();
  const [phase, setPhase] = useState<Phase>({ at: "splash" });
  const playing = phase.at === "play";
  useEffect(() => {
    onPlaying?.(playing);
    return () => onPlaying?.(false);
  }, [playing, onPlaying]);
  const [prefs, setPrefs] = useState<BrewPrefs>(DEFAULT_PREFS);
  const [data, setData] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; data: BrewData }
  >({ status: "loading" });

  const fetchData = useCallback(() => {
    setData({ status: "loading" });
    load(branchId).then(
      (d) => setData({ status: "ready", data: d }),
      (e) =>
        setData({
          status: "error",
          message:
            e instanceof Error
              ? e.message
              : "Không tải được dữ liệu game. Thử lại sau.",
        })
    );
  }, [branchId, load]);

  useEffect(fetchData, [fetchData]);
  useEffect(() => {
    loadPrefs().then((p) => {
      setPrefs(p);
      applySettings(p.settings);
    });
    return () => stopMusic();
  }, []);

  const updatePrefs = (p: BrewPrefs) => {
    setPrefs(p);
    savePrefs(p);
  };

  const toMenu = () => {
    if (phase.at === "play" || phase.at === "result") playRandomMusic();
    setPhase({ at: "menu" });
  };

  // Nút quay lại Android: màn con của game về màn chờ; ở màn chờ/đang chơi để App xử lý như cũ.
  useEffect(() => {
    if (phase.at !== "settings" && phase.at !== "help" && phase.at !== "result")
      return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      toMenu();
      return true;
    });
    return () => sub.remove();
  });

  const play = () => {
    if (data.status !== "ready") return;
    const seed = Date.now() % 2 ** 31;
    playShiftMusic();
    setPhase({
      at: "play",
      setup: buildSetup(prefs.difficulty, data.data, data.data.layout, seed),
    });
  };

  const end = (result: ShiftResult) => {
    const { best, isNew } = addResult(prefs.best, result);
    if (isNew) updatePrefs({ ...prefs, best });
    playMusic("result");
    setPhase({ at: "result", result, isRecord: isNew });
  };

  const menuData: DataState =
    data.status === "ready"
      ? { status: "ready", recipeCount: data.data.recipes.length }
      : data;

  const body = (() => {
    switch (phase.at) {
      case "splash":
        return (
          <Splash
            onStart={() => {
              playRandomMusic();
              setPhase({ at: "menu" });
            }}
          />
        );
      case "menu":
        return (
          <Menu
            difficulty={prefs.difficulty}
            best={prefs.best}
            data={menuData}
            onPick={(difficulty) => updatePrefs({ ...prefs, difficulty })}
            onPlay={play}
            onRetry={fetchData}
            onHelp={() => setPhase({ at: "help" })}
            onSettings={() => setPhase({ at: "settings" })}
            onOpenRecipes={onOpenRecipes}
          />
        );
      case "settings":
        return (
          <Settings
            settings={prefs.settings}
            onChange={(settings) => {
              applySettings(settings);
              updatePrefs({ ...prefs, settings });
            }}
            layout={data.status === "ready" ? data.data.layout : null}
            isAdmin={isAdmin}
            onSaveLayout={async (layout) => {
              await saveLayout(branchId, layout);
              setData((d) =>
                d.status === "ready"
                  ? { status: "ready", data: { ...d.data, layout } }
                  : d
              );
            }}
            onClose={toMenu}
          />
        );
      case "help":
        return <Help onClose={toMenu} />;
      case "play":
        return (
          <PlayScreen
            setup={phase.setup}
            toppingLayout={phase.setup.toppingLayout ?? []}
            onEnd={end}
            onQuit={toMenu}
            onVibrate={vibrate}
          />
        );
      case "result":
        return (
          <Result
            result={phase.result}
            isRecord={phase.isRecord}
            onAgain={play}
            onHome={toMenu}
          />
        );
    }
  })();

  return <View style={{ flex: 1, backgroundColor: palette.bg }}>{body}</View>;
}
