import {
  Modal,
  Pressable as RNPressable,
  ScrollView,
  View,
} from "react-native";
import type { Tables } from "../lib/database.types";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { SheetRise } from "../ui/SheetRise";
import { Text } from "../ui/Text";
import {
  hasStorage,
  readStorage,
  STORAGE_PLACES,
  STORAGE_STATES,
} from "./storage";

export function StorageSheet({
  item,
  onClose,
}: {
  item: Tables<"items"> | null;
  onClose: () => void;
}) {
  if (!item) return null;

  const storage = readStorage(item.storage);
  const hasData = hasStorage(storage);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Dùng Pressable gốc để nền mờ không bị thu nhỏ 2% khi chạm đóng. */}
        <RNPressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        />
        <SheetRise style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {item.name}
              {item.name_zh ? ` · ${item.name_zh}` : ""}
            </Text>
            <CloseButton onPress={onClose} />
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
          >
            {!hasData ? (
              <Text style={styles.emptyText}>
                Chưa có thông tin bảo quản. Quản trị quán thêm trong Danh mục.
              </Text>
            ) : (
              <>
                {storage.usage ? (
                  <Text style={styles.metaText}>
                    <Text style={styles.metaLabel}>Lượng dùng: </Text>
                    {storage.usage}
                  </Text>
                ) : null}

                <View style={styles.table}>
                  <View style={[styles.row, styles.headRow]}>
                    <Text style={[styles.th, styles.placeCol]}>Bảo quản</Text>
                    {STORAGE_STATES.map((state) => (
                      <Text
                        key={state.key}
                        style={[styles.th, styles.stateCol, styles.cellDivider]}
                      >
                        {state.label}
                      </Text>
                    ))}
                  </View>

                  {STORAGE_PLACES.map((place, index) => (
                    <View
                      key={place.key}
                      style={[
                        styles.row,
                        index === STORAGE_PLACES.length - 1 && styles.lastRow,
                      ]}
                    >
                      <View style={styles.placeCol}>
                        <Text style={styles.placeLabel}>{place.label}</Text>
                        <Text style={styles.placeTemp}>{place.temp}</Text>
                      </View>
                      {STORAGE_STATES.map((state) => {
                        const value = storage[state.key]?.[place.key];
                        return (
                          <Text
                            key={state.key}
                            style={[
                              styles.cellText,
                              styles.stateCol,
                              styles.cellDivider,
                              !value && styles.cellEmpty,
                            ]}
                          >
                            {value ?? "—"}
                          </Text>
                        );
                      })}
                    </View>
                  ))}
                </View>

                {storage.note ? (
                  <Text style={styles.metaText}>
                    <Text style={styles.metaLabel}>Ghi chú: </Text>
                    {storage.note}
                  </Text>
                ) : null}
              </>
            )}
          </ScrollView>
        </SheetRise>
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  sheet: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "85%",
    backgroundColor: c.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: c.line,
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingTop: 14,
    gap: 14,
  },
  emptyText: {
    fontSize: 16,
    color: c.muted,
    lineHeight: 24,
    paddingVertical: 8,
  },
  metaText: {
    fontSize: 16,
    color: c.ink,
    lineHeight: 23,
  },
  metaLabel: {
    fontWeight: "600",
    color: c.muted,
  },
  table: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: c.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  headRow: {
    backgroundColor: c.accentSoft,
  },
  placeCol: {
    flex: 1.15,
    paddingHorizontal: 10,
    paddingVertical: 10,
    justifyContent: "center",
  },
  stateCol: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  cellDivider: {
    borderLeftWidth: 1,
    borderLeftColor: c.line,
  },
  th: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: c.muted,
  },
  placeLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: c.ink,
  },
  placeTemp: {
    fontSize: 12,
    color: c.muted,
    marginTop: 2,
  },
  cellText: {
    fontSize: 15,
    color: c.ink,
    lineHeight: 21,
  },
  cellEmpty: {
    color: c.muted,
  },
}));
