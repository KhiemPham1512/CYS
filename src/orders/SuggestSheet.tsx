import { useEffect, useMemo, useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tables } from "../lib/database.types";
import { formatDayMonth } from "../stock/expiry";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { Pressable } from "../ui/Pressable";
import { Segmented } from "../ui/Segmented";
import { Text } from "../ui/Text";
import { SuggestBlock } from "./SuggestBlock";
import {
  countWarning,
  GUESS_NOTE,
  planDays,
  restNote,
  suggestGroups,
} from "./suggestText";
import {
  forecast,
  type Forecast,
  type ForecastRow,
  type ReplayData,
} from "./suggest";

const AFTER_SLIDE_MS = 320;

export type SuggestData = Omit<ReplayData, "items"> & {
  items: Tables<"items">[];
};

export function SuggestSheet({
  visible,
  onClose,
  data,
  disabled,
  onApply,
}: {
  visible: boolean;
  onClose: () => void;
  data: SuggestData | null;
  disabled: boolean;
  onApply: (rows: ForecastRow[]) => void;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const [plan, setPlan] = useState<Forecast | null>(null);
  const [ahead, setAhead] = useState(0);
  useEffect(() => {
    if (!visible) {
      setPlan(null);
      setAhead(0);
      return;
    }
    if (!data) return;
    const timer = setTimeout(
      () => setPlan(forecast(data, new Date().toISOString())),
      AFTER_SLIDE_MS
    );
    return () => clearTimeout(timer);
  }, [visible, data]);

  const items = useMemo(
    () => new Map(data?.items.map((i) => [i.id, i])),
    [data]
  );
  const days = plan ? planDays(plan) : [];
  const groups = plan && data ? suggestGroups(days[ahead], data.groups) : [];
  const picked = plan?.rows.filter((r) => r.qty > 0) ?? [];
  const warning = plan ? countWarning(plan, items) : null;
  const rest = plan && days[ahead] ? restNote(plan, days[ahead]) : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        style={[styles.container, { paddingTop: top, paddingBottom: bottom }]}
      >
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.title}>AI đề xuất đặt hàng</Text>
            {plan?.countedOn ? (
              <Text style={styles.muted}>
                Tính từ lần Kiểm kho {formatDayMonth(plan.countedOn)}
              </Text>
            ) : null}
          </View>
          <CloseButton onPress={onClose} />
        </View>
        {!plan ? (
          <View style={styles.center}>
            <Text style={styles.empty}>Đang tính đề xuất…</Text>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.empty}>
              Chưa đủ số để đoán. Cần Kiểm kho ít nhất 8 ngày.
            </Text>
          </View>
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.list}>
              <Segmented
                label="Ngày đề xuất"
                options={days.map((d, i) => ({ key: i, label: d.name }))}
                value={ahead}
                onChange={setAhead}
              />
              {rest ? <Text style={styles.warn}>{rest}</Text> : null}
              {warning ? <Text style={styles.warn}>{warning}</Text> : null}
              {(rest ? [] : groups).map((group) => (
                <SuggestBlock
                  key={group.id}
                  group={group}
                  items={items}
                  day={plan.day}
                />
              ))}
              <Text style={styles.muted}>
                Chưa tính nhóm Đóng gói
                {plan.unknown > 0
                  ? `, ${plan.unknown} món chưa đủ số để đoán`
                  : ""}
                .
              </Text>
            </ScrollView>
            <View style={styles.footer}>
              {ahead > 0 ? (
                <Text style={styles.muted}>{GUESS_NOTE}</Text>
              ) : (
                <Pressable
                  style={[
                    styles.primary,
                    (disabled || picked.length === 0) && styles.disabled,
                  ]}
                  disabled={disabled || picked.length === 0}
                  onPress={() => onApply(picked)}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryText}>
                    {!plan.ordering
                      ? "Hôm nay không phải ngày đặt hàng"
                      : picked.length === 0
                        ? "Hôm nay đủ hàng, không cần đặt"
                        : `Áp dụng tất cả ${picked.length} món`}
                  </Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, backgroundColor: c.bg },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
  },
  headText: { flex: 1, minWidth: 0 },
  title: { fontSize: 18, fontWeight: "700", color: c.ink },
  muted: { fontSize: 13, lineHeight: 19, color: c.muted },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  empty: { fontSize: 15, textAlign: "center", color: c.muted },
  list: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    padding: 16,
    paddingTop: 4,
    gap: 16,
  },
  warn: {
    padding: 12,
    borderRadius: 8,
    fontSize: 14,
    fontWeight: "600",
    color: c.amber,
    backgroundColor: c.amberSoft,
    overflow: "hidden",
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  primary: {
    width: "100%",
    maxWidth: 608,
    alignSelf: "center",
    minHeight: 48,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.accentDeep,
  },
  disabled: { opacity: 0.5 },
  primaryText: { fontSize: 16, fontWeight: "600", color: c.onAccent },
}));
