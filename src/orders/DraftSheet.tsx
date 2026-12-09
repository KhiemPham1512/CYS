import { useRef, type ComponentRef } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import type { SheetModel } from "./exportSheet";
import { PaperSheet } from "./PaperSheet";

// Đơn đang đặt của một Nhóm, vẽ đúng mẫu tờ "ĐẶT HÀNG" của Xuất ảnh. Đặt xong thì nháp trống nên tờ cũng trống;
// đơn đã đặt xem ở Xuất ảnh.
export function DraftSheet({
  visible,
  onClose,
  model,
  date,
}: {
  visible: boolean;
  onClose: () => void;
  model: SheetModel | null;
  date: string;
}) {
  const { width } = useWindowDimensions();
  const shot = useRef<ComponentRef<typeof View>>(null);
  const { top, bottom } = useSafeAreaInsets();
  return (
    // Vẽ tràn trên mọi Android (15+ vốn bị ép vậy) rồi tự chừa thanh trạng thái và thanh điều hướng.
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
          <CloseButton onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={styles.paper}>
          {model ? (
            <PaperSheet
              shotRef={shot}
              model={model}
              date={date}
              orderer=""
              width={Math.min(width - 24, 560)}
            />
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, backgroundColor: c.bg },
  head: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 8,
  },
  paper: { alignItems: "center", paddingVertical: 12 },
}));
