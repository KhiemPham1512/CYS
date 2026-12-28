import { createElement, useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { dataUriToFile, shareOrDownload } from "./webImage";

export type Shot = { name: string; uri: string };

export function WebShots({
  shots,
  onClose,
}: {
  shots: Shot[] | null;
  onClose: () => void;
}) {
  const [failed, setFailed] = useState(false);

  const close = () => {
    setFailed(false);
    onClose();
  };

  const share = async (s: Shot) => {
    setFailed(false);
    try {
      await shareOrDownload(dataUriToFile(s.uri, s.name));
    } catch {
      setFailed(true);
    }
  };

  return (
    <Modal
      visible={shots !== null}
      animationType="slide"
      onRequestClose={close}
    >
      <View style={styles.modal}>
        <View style={styles.modalHead}>
          <CloseButton onPress={close} />
        </View>
        <ScrollView contentContainerStyle={styles.pad}>
          {/* shortcut: mọi ảnh (PNG 1240x1754 dạng data URI) nằm cùng lúc trong bộ nhớ; ít Nhóm nên chưa tách, nặng máy thì cho lưu từng Nhóm. */}
          {(shots ?? []).map((s, i) => (
            <View key={`${i}-${s.name}`} style={styles.shotCard}>
              {createElement("img", {
                src: s.uri,
                alt: s.name,
                style: { width: "100%", height: "auto" },
              })}
              <Pressable
                style={styles.primary}
                onPress={() => void share(s)}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>Lưu ảnh</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
        {failed ? (
          <Text style={styles.error}>Không lưu được ảnh. Thử lại.</Text>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  modal: { flex: 1, backgroundColor: c.bg, paddingTop: 40 },
  modalHead: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 8,
  },
  pad: { padding: 16, gap: 8 },
  shotCard: { gap: 8, marginBottom: 16 },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  error: { color: c.red, fontSize: 14, textAlign: "center", padding: 8 },
}));
