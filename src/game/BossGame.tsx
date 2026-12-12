import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { ActivityIndicator, Animated, ScrollView, View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { loadCatalog } from "../catalog/api";
import { readStorage } from "../catalog/storage";
import { useTheme } from "../theme/ThemeContext";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { useReduceMotion } from "../ui/motion";
import { buildQuestions, type Question, type QuizItem } from "./quiz";

const BOSS_HP = 10;
const TIME_LIMIT = 60;
const MIN_QUESTIONS = 4;
const WRONG_PENALTY = 5;
const WRONG_FEEDBACK_MS = 700;
const LONG_CHOICE_CHARS = 20;

// Ký hiệu trong câu hỏi, theo đầu bảng "Cách thức bảo quản" của tài liệu pha chế.
const LEGEND: [string, string][] = [
  ["Đã khui", "đã mở bao bì, đang dùng dở"],
  ["Chưa khui", "còn nguyên bao bì"],
  ["Nhiệt độ thường", "22°C, tránh ánh nắng trực tiếp"],
  ["Tủ mát", "0–6°C (tủ lạnh đứng, tủ lạnh nằm)"],
  ["Tủ đông", "−18 đến −20°C"],
  ["Thành phẩm", "đã pha, nấu xong"],
];

type Phase = "start" | "playing" | "won" | "lost";

type GameState = {
  phase: Phase;
  hp: number;
  timeLeft: number;
  deck: Question[];
  index: number;
  revealWrong: { picked: number; correct: number } | null;
};

type GameAction =
  | { type: "start"; deck: Question[] }
  | { type: "tick" }
  | { type: "answer_correct" }
  | { type: "answer_wrong"; picked: number; correct: number }
  | { type: "next_after_wrong" }
  | { type: "reset" };

const INITIAL_GAME: GameState = {
  phase: "start",
  hp: BOSS_HP,
  timeLeft: TIME_LIMIT,
  deck: [],
  index: 0,
  revealWrong: null,
};

function shuffleQuestions(
  list: readonly Question[],
  avoidKey?: string
): Question[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  // Tránh lặp ngay câu vừa trả lời khi xáo lại bộ câu hỏi
  if (avoidKey && out.length > 1 && out[0].key === avoidKey) {
    const tmp = out[0];
    out[0] = out[1];
    out[1] = tmp;
  }
  return out;
}

function advanceQuestion(
  deck: Question[],
  index: number
): { deck: Question[]; index: number } {
  if (index + 1 < deck.length) {
    return { deck, index: index + 1 };
  }
  return {
    deck: shuffleQuestions(deck, deck[index]?.key),
    index: 0,
  };
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "start":
      return {
        phase: "playing",
        hp: BOSS_HP,
        timeLeft: TIME_LIMIT,
        deck: action.deck,
        index: 0,
        revealWrong: null,
      };
    case "tick": {
      if (state.phase !== "playing") return state;
      const nextTime = Math.max(0, state.timeLeft - 1);
      if (nextTime <= 0) {
        return { ...state, timeLeft: 0, phase: "lost", revealWrong: null };
      }
      return { ...state, timeLeft: nextTime };
    }
    case "answer_correct": {
      if (state.phase !== "playing" || state.revealWrong !== null) {
        return state;
      }
      const nextHp = Math.max(0, state.hp - 1);
      if (nextHp <= 0) {
        return { ...state, hp: 0, phase: "won", revealWrong: null };
      }
      const next = advanceQuestion(state.deck, state.index);
      return { ...state, hp: nextHp, deck: next.deck, index: next.index };
    }
    case "answer_wrong": {
      if (state.phase !== "playing" || state.revealWrong !== null) {
        return state;
      }
      const nextTime = Math.max(0, state.timeLeft - WRONG_PENALTY);
      if (nextTime <= 0) {
        return { ...state, timeLeft: 0, phase: "lost", revealWrong: null };
      }
      return {
        ...state,
        timeLeft: nextTime,
        revealWrong: { picked: action.picked, correct: action.correct },
      };
    }
    case "next_after_wrong": {
      if (state.phase !== "playing" || state.revealWrong === null) {
        return state;
      }
      const next = advanceQuestion(state.deck, state.index);
      return {
        ...state,
        deck: next.deck,
        index: next.index,
        revealWrong: null,
      };
    }
    case "reset":
      return INITIAL_GAME;
  }
}

function BossArt({
  palette,
  defeated = false,
}: {
  palette: Palette;
  defeated?: boolean;
}) {
  return (
    <Svg width={120} height={108} viewBox="0 0 120 108" accessible={false}>
      {/* Sừng nhỏ */}
      <Path
        d="M34 32 C28 16, 36 10, 44 24 Z"
        fill={palette.accentDeep}
        stroke={palette.ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M86 32 C92 16, 84 10, 76 24 Z"
        fill={palette.accentDeep}
        stroke={palette.ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Thân tròn */}
      <Ellipse
        cx={60}
        cy={62}
        rx={42}
        ry={36}
        fill={palette.accent}
        stroke={palette.accentDeep}
        strokeWidth={2.5}
      />

      {/* Má hồng */}
      <Ellipse
        cx={33}
        cy={66}
        rx={7}
        ry={4.5}
        fill={palette.accentSoft}
        opacity={0.75}
      />
      <Ellipse
        cx={87}
        cy={66}
        rx={7}
        ry={4.5}
        fill={palette.accentSoft}
        opacity={0.75}
      />

      {/* Mắt */}
      {defeated ? (
        <>
          <Path
            d="M39 51 L49 61 M49 51 L39 61"
            stroke={palette.surface}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <Path
            d="M71 51 L81 61 M81 51 L71 61"
            stroke={palette.surface}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Circle cx={44} cy={55} r={8} fill={palette.surface} />
          <Circle cx={76} cy={55} r={8} fill={palette.surface} />
          <Circle cx={45} cy={55} r={4} fill={palette.ink} />
          <Circle cx={77} cy={55} r={4} fill={palette.ink} />
          <Circle cx={46.5} cy={53.5} r={1.5} fill={palette.surface} />
          <Circle cx={78.5} cy={53.5} r={1.5} fill={palette.surface} />
        </>
      )}

      {/* Miệng */}
      {defeated ? (
        <Path
          d="M48 76 Q54 71 60 76 Q66 81 72 76"
          fill="none"
          stroke={palette.ink}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ) : (
        <>
          <Path
            d="M46 72 Q60 84 74 72 Z"
            fill={palette.ink}
            stroke={palette.ink}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path d="M51 73 L55 78 L58 73 Z" fill={palette.surface} />
        </>
      )}
    </Svg>
  );
}

export function BossGame({ branchId }: { branchId: string }) {
  const { palette } = useTheme();
  const reduceMotion = useReduceMotion();
  const [quizItems, setQuizItems] = useState<QuizItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [state, dispatch] = useReducer(gameReducer, INITIAL_GAME);

  const shake = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    dispatch({ type: "reset" });

    loadCatalog(branchId)
      .then(({ items }) => {
        if (cancelled) return;
        const visible: QuizItem[] = items
          .filter((item) => !item.is_hidden)
          .map((item) => ({
            id: item.id,
            name: item.name,
            storage: readStorage(item.storage),
          }));
        setQuizItems(visible);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Không tải được dữ liệu bảo quản. Kiểm tra mạng.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [branchId, reloadTick]);

  const initialCount = useMemo(
    () => buildQuestions(quizItems, Math.random).length,
    [quizItems]
  );

  useEffect(() => {
    if (state.phase !== "playing") return;
    const id = setInterval(() => {
      dispatch({ type: "tick" });
    }, 1000);
    return () => clearInterval(id);
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== "playing" || !state.revealWrong) return;
    const id = setTimeout(() => {
      dispatch({ type: "next_after_wrong" });
    }, WRONG_FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [state.phase, state.revealWrong]);

  const triggerHitAnimation = useCallback(() => {
    if (reduceMotion) return;
    shake.setValue(0);
    flash.setValue(1);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(shake, {
          toValue: -8,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: 8,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: -5,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: 5,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: 0,
          duration: 45,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(flash, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [flash, reduceMotion, shake]);

  const startGame = useCallback(() => {
    shake.setValue(0);
    flash.setValue(0);
    const deck = buildQuestions(quizItems, Math.random);
    dispatch({ type: "start", deck });
  }, [flash, quizItems, shake]);

  const handlePickChoice = useCallback(
    (picked: number, correct: number) => {
      if (state.phase !== "playing" || state.revealWrong !== null) return;
      if (picked === correct) {
        triggerHitAnimation();
        dispatch({ type: "answer_correct" });
      } else {
        dispatch({ type: "answer_wrong", picked, correct });
      }
    },
    [state.phase, state.revealWrong, triggerHitAnimation]
  );

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator color={palette.accentDeep} />
        <Text style={styles.mutedText}>Đang tải câu hỏi...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Không tải được</Text>
          <Text style={styles.bodyText}>{error}</Text>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => setReloadTick((n) => n + 1)}
            accessibilityRole="button"
            accessibilityLabel="Thử lại"
          >
            <Text style={styles.primaryBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (initialCount < MIN_QUESTIONS) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Đánh boss hạn dùng</Text>
          <Text style={styles.bodyText}>
            Chưa đủ dữ liệu bảo quản để chơi. Quản trị quán thêm Bảo quản cho
            món trong Danh mục.
          </Text>
        </View>
      </View>
    );
  }

  if (state.phase === "start") {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.centerContent}
      >
        <View style={styles.card}>
          <View style={styles.bossWrap}>
            <BossArt palette={palette} />
          </View>
          <Text style={styles.pageTitle}>Đánh boss hạn dùng</Text>
          <Text style={styles.rulesText}>
            Trả lời đúng để trừ máu boss. Sai bị trừ 5 giây.
          </Text>
          <View style={styles.legend}>
            <Text style={styles.legendTitle}>Cách đọc câu hỏi</Text>
            {LEGEND.map(([term, meaning]) => (
              <Text key={term} style={styles.legendLine}>
                <Text style={styles.legendTerm}>{term}: </Text>
                {meaning}
              </Text>
            ))}
          </View>
          <Pressable
            style={styles.primaryBtn}
            onPress={startGame}
            accessibilityRole="button"
            accessibilityLabel="Bắt đầu"
          >
            <Text style={styles.primaryBtnText}>Bắt đầu</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (state.phase === "won" || state.phase === "lost") {
    const won = state.phase === "won";
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.centerContent}
      >
        <View style={styles.card}>
          <View style={styles.bossWrap}>
            <BossArt palette={palette} defeated={won} />
          </View>
          <Text style={styles.pageTitle}>
            {won ? "Hạ boss rồi!" : `Hết giờ! Boss còn ${state.hp} máu`}
          </Text>
          {won ? (
            <Text style={styles.rulesText}>Còn {state.timeLeft} giây</Text>
          ) : null}
          <Pressable
            style={styles.primaryBtn}
            onPress={startGame}
            accessibilityRole="button"
            accessibilityLabel="Chơi lại"
          >
            <Text style={styles.primaryBtnText}>Chơi lại</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  const question = state.deck[state.index];
  if (!question) return null;

  const singleColumn = question.choices.some(
    (choice) => choice.length > LONG_CHOICE_CHARS
  );
  const lowTime = state.timeLeft <= 10;
  const hpPercent = `${(state.hp / BOSS_HP) * 100}%` as const;

  const renderChoice = (choice: string, idx: number, flexRow: boolean) => {
    const reveal = state.revealWrong;
    const isCorrect = reveal !== null && idx === reveal.correct;
    const isWrongPicked =
      reveal !== null && idx === reveal.picked && idx !== reveal.correct;

    return (
      <Pressable
        key={idx}
        style={[
          styles.choiceBtn,
          flexRow && styles.choiceHalf,
          isCorrect && styles.choiceCorrect,
          isWrongPicked && styles.choiceWrong,
        ]}
        onPress={() => handlePickChoice(idx, question.answer)}
        disabled={reveal !== null}
        accessibilityRole="button"
        accessibilityLabel={choice}
        accessibilityState={{ disabled: reveal !== null }}
      >
        <Text
          style={[
            styles.choiceText,
            isCorrect && styles.choiceCorrectText,
            isWrongPicked && styles.choiceWrongText,
          ]}
        >
          {choice}
        </Text>
      </Pressable>
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.playContent}
    >
      <View style={styles.container}>
        <View style={styles.statusCard}>
          <View style={styles.statusTop}>
            <Text style={styles.hpLabel}>
              Máu boss {state.hp}/{BOSS_HP}
            </Text>
            <View style={[styles.timerChip, lowTime && styles.timerChipLow]}>
              <Text style={[styles.timerText, lowTime && styles.timerTextLow]}>
                {state.timeLeft} giây
              </Text>
            </View>
          </View>
          <View style={styles.hpTrack}>
            <View style={[styles.hpFill, { width: hpPercent }]} />
          </View>
        </View>

        <Animated.View
          style={[
            styles.bossWrap,
            {
              opacity: flash.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [1, 0.25, 1],
              }),
              transform: [{ translateX: shake }],
            },
          ]}
        >
          <BossArt palette={palette} />
        </Animated.View>

        <View style={styles.questionCard}>
          <Text style={styles.questionText}>{question.prompt}</Text>
        </View>

        {singleColumn ? (
          <View style={styles.choiceCol}>
            {question.choices.map((choice, idx) =>
              renderChoice(choice, idx, false)
            )}
          </View>
        ) : (
          <View style={styles.choiceCol}>
            <View style={styles.choiceRow}>
              {question.choices
                .slice(0, 2)
                .map((choice, idx) => renderChoice(choice, idx, true))}
            </View>
            <View style={styles.choiceRow}>
              {question.choices
                .slice(2, 4)
                .map((choice, idx) => renderChoice(choice, idx + 2, true))}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = themedStyles((c: Palette) => ({
  screen: {
    flex: 1,
    backgroundColor: c.bg,
  },
  centerScreen: {
    flex: 1,
    backgroundColor: c.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 12,
  },
  centerContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  playContent: {
    flexGrow: 1,
    padding: 16,
    alignItems: "center",
  },
  container: {
    width: "100%",
    maxWidth: 560,
    gap: 14,
  },
  card: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    gap: 14,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: c.ink,
    textAlign: "center",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
    textAlign: "center",
  },
  bodyText: {
    fontSize: 16,
    color: c.muted,
    lineHeight: 24,
    textAlign: "center",
  },
  rulesText: {
    fontSize: 16,
    color: c.ink,
    lineHeight: 24,
    textAlign: "center",
  },
  mutedText: {
    fontSize: 16,
    color: c.muted,
  },
  legend: {
    alignSelf: "stretch",
    backgroundColor: c.bg,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  legendTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: c.ink,
  },
  legendLine: {
    fontSize: 15,
    color: c.ink,
    lineHeight: 22,
  },
  legendTerm: {
    fontWeight: "700",
  },
  primaryBtn: {
    minHeight: 48,
    minWidth: 160,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: c.accentDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: c.onAccent,
  },
  statusCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  statusTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  hpLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: c.ink,
  },
  timerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.accentSoft,
  },
  timerChipLow: {
    borderColor: c.red,
    backgroundColor: c.redSoft,
  },
  timerText: {
    fontSize: 15,
    fontWeight: "700",
    color: c.accentDeep,
  },
  timerTextLow: {
    color: c.red,
  },
  hpTrack: {
    height: 12,
    borderRadius: 8,
    backgroundColor: c.accentSoft,
    overflow: "hidden",
  },
  hpFill: {
    height: "100%",
    borderRadius: 8,
    backgroundColor: c.accentDeep,
  },
  bossWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  questionCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 18,
  },
  questionText: {
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
    lineHeight: 26,
  },
  choiceCol: {
    gap: 10,
  },
  choiceRow: {
    flexDirection: "row",
    gap: 10,
  },
  choiceBtn: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceHalf: {
    flex: 1,
  },
  choiceCorrect: {
    borderColor: c.green,
    backgroundColor: c.greenSoft,
  },
  choiceWrong: {
    borderColor: c.red,
    backgroundColor: c.redSoft,
  },
  choiceText: {
    fontSize: 16,
    fontWeight: "600",
    color: c.ink,
    textAlign: "center",
    lineHeight: 22,
  },
  choiceCorrectText: {
    color: c.green,
    fontWeight: "700",
  },
  choiceWrongText: {
    color: c.red,
  },
}));
