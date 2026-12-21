// Sổ công thức: danh sách món theo nhóm + ô tìm; chạm món mở trang món (đè lên, danh sách giữ chỗ cuộn).
import { useCallback, useEffect, useMemo, useState } from "react";
import { SectionList, StyleSheet, View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Glyph } from "../ui/icons";
import { Loading } from "../ui/Loading";
import { Pressable } from "../ui/Pressable";
import { SearchInput } from "../ui/SearchInput";
import { Text } from "../ui/Text";
import { loadRecipes } from "./api";
import { groupRecipes } from "./book";
import { RecipeDetail } from "./RecipeDetail";

type Book = Awaited<ReturnType<typeof loadRecipes>>;

export function RecipeBookScreen({
  load = loadRecipes,
}: {
  load?: () => Promise<Book>; // bản xem thử đưa dữ liệu hư cấu
}) {
  const { palette } = useTheme();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setBook(null);
    setError(null);
    load()
      .then((b) => !cancelled && setBook(b))
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(
          e instanceof Error
            ? e.message
            : "Không tải được Công thức. Kiểm tra mạng rồi thử lại."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [load, tick]);

  const sections = useMemo(
    () => (book ? groupRecipes(book.recipes, query) : []),
    [book, query]
  );
  const open = book?.recipes.find((r) => r.id === openId) ?? null;
  const close = useCallback(() => setOpenId(null), []);

  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          style={styles.retry}
          onPress={() => setTick((n) => n + 1)}
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>Thử lại</Text>
        </Pressable>
      </View>
    );
  if (!book) return <Loading />;
  if (!book.recipes.length)
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>
          Sổ công thức chưa có món nào. Quản trị cấp cao nhập món xong sẽ hiện ở
          đây.
        </Text>
      </View>
    );

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <SearchInput
          style={styles.search}
          placeholder="Tìm món"
          accessibilityLabel="Tìm món"
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <Text style={[styles.emptyText, styles.emptyList]}>
            Không có món phù hợp.
          </Text>
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.groupTitle} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <Pressable
            style={({ pressed }) => [
              styles.row,
              index === 0 && styles.rowFirst,
              index === section.data.length - 1 && styles.rowLast,
              pressed && styles.rowPressed,
            ]}
            onPress={() => setOpenId(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Xem công thức ${item.name}`}
          >
            <Text style={styles.rowName}>{item.name}</Text>
            <Glyph name="chev" color={palette.muted} size={18} />
          </Pressable>
        )}
      />
      {open && (
        <View style={[StyleSheet.absoluteFill, styles.detail]}>
          <RecipeDetail
            key={open.id}
            recipe={open}
            doses={book.toppingDoses}
            onBack={close}
          />
        </View>
      )}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1, backgroundColor: c.bg },
  toolbar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  search: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    fontSize: 16,
    color: c.ink,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 120, // chừa chỗ thanh tab nổi
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: c.muted,
    marginTop: 16,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 14,
    backgroundColor: c.surface,
    borderColor: c.line,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
  },
  rowFirst: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  rowLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  rowPressed: { backgroundColor: c.accentSoft },
  rowName: { flex: 1, fontSize: 16, color: c.ink },
  detail: { backgroundColor: c.bg },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  emptyText: { fontSize: 15, color: c.muted, textAlign: "center" },
  emptyList: { marginTop: 32 },
  errorText: { fontSize: 15, color: c.red, textAlign: "center" },
  retry: {
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
    minHeight: 44,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  retryText: { fontSize: 16, fontWeight: "600", color: c.accentDeep },
}));
