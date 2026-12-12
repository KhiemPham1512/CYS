import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Modal,
  Pressable as RNPressable,
  View,
  type AppStateStatus,
} from "react-native";
import { loadCatalog } from "../catalog/api";
import { localDate } from "../stock/ledger";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { useReduceMotion } from "../ui/motion";
import { Pressable } from "../ui/Pressable";
import { SheetRise } from "../ui/SheetRise";
import { Text } from "../ui/Text";
import {
  buildQuestions,
  POPUP_TITLES,
  recordPopup,
  shouldShowPopup,
  toQuizItems,
  type PopupLog,
  type Question,
} from "./quiz";

const MAX_QUESTIONS_PER_POPUP = 3;
const LONG_CHOICE_CHARS = 24;

function popupStorageKey(userId: string): string {
  return `quizPopup:${userId}`;
}

function parsePopupLog(raw: string | null): PopupLog | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      const obj = parsed as Record<string, unknown>;
      if (
        typeof obj.day === "string" &&
        typeof obj.count === "number" &&
        Number.isFinite(obj.count) &&
        typeof obj.lastAt === "number" &&
        Number.isFinite(obj.lastAt)
      ) {
        return { day: obj.day, count: obj.count, lastAt: obj.lastAt };
      }
    }
  } catch {
    // Dữ liệu hỏng coi như chưa có lịch sử để không làm văng app
  }
  return null;
}

function chunkChoices(choices: readonly string[], size: number): string[][] {
  const rows: string[][] = [];
  for (let i = 0; i < choices.length; i += size) {
    rows.push(choices.slice(i, i + size));
  }
  return rows;
}

export function QuizPopup({
  branchId,
  userId,
}: {
  branchId: string;
  userId: string;
}) {
  const reduceMotion = useReduceMotion();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [title, setTitle] = useState(POPUP_TITLES[0]);

  const shakeX = useRef(new Animated.Value(0)).current;
  // Giữ trạng thái mở/đang tải qua ref để AppState quay lại active không mở đè popup đang trả lời
  const openRef = useRef(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    openRef.current = false;
    checkingRef.current = false;
    setQuestions([]);
    setIndex(0);
    setPicked(null);
    shakeX.stopAnimation();
    shakeX.setValue(0);

    async function maybeShow() {
      if (!branchId || !userId) return;
      if (openRef.current || checkingRef.current) return;
      checkingRef.current = true;
      try {
        const key = popupStorageKey(userId);
        const raw = await AsyncStorage.getItem(key);
        if (cancelled) return;

        const log = parsePopupLog(raw);
        const now = Date.now();
        const today = localDate(new Date(now).toISOString());
        if (!shouldShowPopup(log, today, now, Math.random)) return;

        const { items } = await loadCatalog(branchId);
        if (cancelled || openRef.current) return;

        const quizItems = toQuizItems(items);

        const built = buildQuestions(quizItems, Math.random);
        if (built.length === 0) return;

        const pickedQuestions = built.slice(0, MAX_QUESTIONS_PER_POPUP);
        const randomTitle =
          POPUP_TITLES[Math.floor(Math.random() * POPUP_TITLES.length)] ??
          POPUP_TITLES[0];

        openRef.current = true;
        setTitle(randomTitle);
        setQuestions(pickedQuestions);
        setIndex(0);
        setPicked(null);
        shakeX.setValue(0);

        const nextLog = recordPopup(log, today, Date.now());
        await AsyncStorage.setItem(key, JSON.stringify(nextLog));
      } catch {
        // Bỏ qua mọi lỗi mạng hoặc bộ nhớ để không gián đoạn thao tác chính
      } finally {
        checkingRef.current = false;
      }
    }

    void maybeShow();

    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (next === "active") {
        void maybeShow();
      }
    });

    return () => {
      cancelled = true;
      sub.remove();
      shakeX.stopAnimation();
    };
  }, [branchId, userId, shakeX]);

  const question = questions[index];
  if (!question) return null;

  const answered = picked !== null;
  const isCorrect = picked === question.answer;
  const hasNext = index + 1 < questions.length;
  const singleColumn = question.choices.some(
    (choice) => choice.length > LONG_CHOICE_CHARS
  );
  const rows = singleColumn
    ? chunkChoices(question.choices, 1)
    : chunkChoices(question.choices, 2);

  function closePopup() {
    shakeX.stopAnimation();
    shakeX.setValue(0);
    openRef.current = false;
    setQuestions([]);
    setIndex(0);
    setPicked(null);
  }

  function handleNext() {
    if (!hasNext) return;
    shakeX.stopAnimation();
    shakeX.setValue(0);
    setIndex((prev) => prev + 1);
    setPicked(null);
  }

  function handlePick(choiceIndex: number) {
    if (answered) return;
    setPicked(choiceIndex);
    if (choiceIndex !== question.answer && !reduceMotion) {
      shakeX.stopAnimation();
      shakeX.setValue(0);
      Animated.sequence([
        Animated.timing(shakeX, {
          toValue: -8,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shakeX, {
          toValue: 8,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shakeX, {
          toValue: -6,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shakeX, {
          toValue: 6,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shakeX, {
          toValue: -3,
          duration: 45,
          useNativeDriver: true,
        }),
        Animated.timing(shakeX, {
          toValue: 0,
          duration: 45,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closePopup}
    >
      <View style={styles.overlay}>
        {/* Dùng Pressable gốc để nền mờ không bị thu nhỏ 2% khi chạm đóng. */}
        <RNPressable
          style={styles.backdrop}
          onPress={closePopup}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        />
        <SheetRise pop style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.prompt}>{question.prompt}</Text>
          <Text style={styles.hint}>
            Đã khui: đã mở bao bì · Chưa khui: còn nguyên bao bì
          </Text>

          <View style={styles.choicesWrap}>
            {rows.map((row, rowIdx) => (
              <View
                key={rowIdx}
                style={singleColumn ? styles.singleColRow : styles.gridRow}
              >
                {row.map((choice, colIdx) => {
                  const choiceIndex = singleColumn
                    ? rowIdx
                    : rowIdx * 2 + colIdx;
                  const isAnswer = answered && choiceIndex === question.answer;
                  const isWrongPicked =
                    answered &&
                    choiceIndex === picked &&
                    choiceIndex !== question.answer;
                  const isDimmed = answered && !isAnswer && !isWrongPicked;

                  return (
                    <Animated.View
                      key={choiceIndex}
                      style={[
                        !singleColumn && styles.gridCell,
                        isWrongPicked && {
                          transform: [{ translateX: shakeX }],
                        },
                      ]}
                    >
                      <Pressable
                        style={[
                          styles.choiceBtn,
                          !singleColumn && styles.choiceBtnGrid,
                          isAnswer && styles.choiceCorrect,
                          isWrongPicked && styles.choiceWrong,
                          isDimmed && styles.choiceDimmed,
                        ]}
                        disabled={answered}
                        onPress={() => handlePick(choiceIndex)}
                        accessibilityRole="button"
                        accessibilityLabel={choice}
                        accessibilityState={{
                          disabled: answered,
                          selected: picked === choiceIndex,
                        }}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            isAnswer && styles.choiceTextCorrect,
                            isWrongPicked && styles.choiceTextWrong,
                          ]}
                        >
                          {choice}
                        </Text>
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </View>

          {answered ? (
            <Text
              accessibilityRole="alert"
              style={[
                styles.feedback,
                isCorrect ? styles.feedbackCorrect : styles.feedbackWrong,
              ]}
            >
              {isCorrect
                ? "Chuẩn luôn!"
                : `Chưa đúng, đáp án là: ${question.choices[question.answer]}`}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {!answered ? (
              <Pressable
                style={styles.secondaryBtn}
                onPress={closePopup}
                accessibilityRole="button"
                accessibilityLabel="Để sau"
              >
                <Text style={styles.secondaryBtnText}>Để sau</Text>
              </Pressable>
            ) : (
              <>
                {hasNext ? (
                  <Pressable
                    style={styles.primaryBtn}
                    onPress={handleNext}
                    accessibilityRole="button"
                    accessibilityLabel="Câu nữa"
                  >
                    <Text style={styles.primaryBtnText}>Câu nữa</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  style={hasNext ? styles.secondaryBtn : styles.primaryBtn}
                  onPress={closePopup}
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                >
                  <Text
                    style={
                      hasNext ? styles.secondaryBtnText : styles.primaryBtnText
                    }
                  >
                    Đóng
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </SheetRise>
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  card: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: c.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    padding: 20,
    gap: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: c.accentDeep,
    textAlign: "center",
  },
  prompt: {
    fontSize: 17,
    fontWeight: "600",
    color: c.ink,
    lineHeight: 24,
    textAlign: "center",
  },
  hint: {
    fontSize: 13,
    color: c.muted,
    textAlign: "center",
  },
  choicesWrap: {
    gap: 10,
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  singleColRow: {
    width: "100%",
  },
  gridCell: {
    flex: 1,
  },
  choiceBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.bg,
    justifyContent: "center",
    alignItems: "center",
  },
  choiceBtnGrid: {
    flex: 1,
  },
  choiceCorrect: {
    backgroundColor: c.greenSoft,
    borderColor: c.green,
  },
  choiceWrong: {
    backgroundColor: c.redSoft,
    borderColor: c.red,
  },
  choiceDimmed: {
    opacity: 0.6,
  },
  choiceText: {
    fontSize: 15,
    fontWeight: "500",
    color: c.ink,
    textAlign: "center",
    lineHeight: 20,
    // Android: chữ đo vừa khít một dòng lúc vẽ lại xuống dòng và bị cắt; giãn đủ ngang nút để tránh
    alignSelf: "stretch",
  },
  choiceTextCorrect: {
    color: c.green,
    fontWeight: "700",
  },
  choiceTextWrong: {
    color: c.red,
    fontWeight: "700",
  },
  feedback: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 22,
  },
  feedbackCorrect: {
    color: c.green,
  },
  feedbackWrong: {
    color: c.red,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: c.accentDeep,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: c.onAccent,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.accentDeep,
    backgroundColor: c.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: c.accentDeep,
  },
}));
