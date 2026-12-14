import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { Pressable } from "../ui/Pressable";
import { fontFamily } from "../ui/motion";
import { enableWebPush, webPushState, type WebPushState } from "./webPush";

// Thẻ cấu hình Web Push trong Menu (chỉ hiển thị trên web).
export function WebPushCard() {
  const { palette } = useTheme();
  const [state, setState] = useState<WebPushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let alive = true;
    webPushState().then(
      (next) => {
        if (alive) setState(next);
      },
      () => {}
    );
    return () => {
      alive = false;
    };
  }, []);

  if (Platform.OS !== "web" || state === null || state === "unsupported") {
    return null;
  }

  async function handleEnable() {
    setBusy(true);
    setError(null);
    try {
      const next = await enableWebPush();
      setState(next);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không bật được thông báo."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Text style={[styles.group, { color: palette.muted }]}>THÔNG BÁO</Text>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.line },
        ]}
      >
        {state === "on" && (
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: palette.ink }]}>
              Thông báo
            </Text>
            <Text style={[styles.rowValue, { color: palette.muted }]}>
              Đang bật
            </Text>
          </View>
        )}

        {state === "off" && (
          <>
            <Text style={[styles.text, { color: palette.muted }]}>
              Nhận tin Bàn giao ca, Ghi dùng và Hạn dùng cả khi đã đóng app.
            </Text>
            <Pressable
              style={[
                styles.btn,
                {
                  backgroundColor: palette.accent,
                  borderColor: palette.accent,
                },
                busy && { opacity: 0.6 },
              ]}
              onPress={handleEnable}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Bật thông báo"
            >
              <Text style={styles.btnText}>
                {busy ? "Đang bật…" : "Bật thông báo"}
              </Text>
            </Pressable>
            {error && (
              <Text style={[styles.text, { color: palette.red }]}>{error}</Text>
            )}
          </>
        )}

        {state === "needs-install" && (
          <Text style={[styles.text, { color: palette.ink }]}>
            Trên iPhone: mở trang này bằng Safari, bấm Chia sẻ → Thêm vào MH
            chính, mở app từ biểu tượng đó rồi bật thông báo tại đây.
          </Text>
        )}

        {state === "denied" && (
          <Text style={[styles.text, { color: palette.ink }]}>
            Thông báo đang bị chặn. Bật lại trong cài đặt của trình duyệt
            (iPhone: Cài đặt → Thông báo → CYS).
          </Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  group: {
    fontSize: 11,
    letterSpacing: 1.2,
    fontFamily: fontFamily.semi,
    marginTop: 4,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: "hidden",
    padding: 14,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: fontFamily.medium,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: fontFamily.regular,
  },
  text: {
    fontSize: 13,
    fontFamily: fontFamily.regular,
  },
  btn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 18,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    color: "#fff",
    fontFamily: fontFamily.semi,
  },
});
