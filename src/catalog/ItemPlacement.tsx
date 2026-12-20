import { useMemo, useState } from "react";
import { View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { TextInput } from "../ui/TextInput";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import type { Tables } from "../lib/database.types";
import {
  categoryOf,
  defaultAfter,
  groupCategories,
  groupLine,
  placeSpots,
  prevId,
  sameCategory,
  type SheetCategory,
  sortOrderAfter,
  startOfCategoryAfter,
  withCategory,
} from "./itemFormModel";

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={selected}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

// Món đứng ở đâu trên tờ Xuất ảnh: Loại (cột LOẠI) và đứng sau món nào trong Nhóm.
export function usePlacement(
  items: Tables<"items">[],
  groupId: string,
  initial: Tables<"items"> | null
) {
  // Loại: một loại đã có của Nhóm, null = theo tên Nhóm, hoặc đang gõ Loại mới.
  const [cat, setCat] = useState<SheetCategory | null>(null);
  const [newCat, setNewCat] = useState<SheetCategory | null>(null);
  const [after, setAfter] = useState<string | null>(null); // đứng sau món này; null = đầu Nhóm
  // Nhóm đã chia loại thì món mới phải chọn loại (không ngầm theo tên Nhóm: ảnh sẽ in sai loại).
  const [catPicked, setCatPicked] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);
  const [origAfter, setOrigAfter] = useState<string | null | undefined>(); // vị trí lúc mở form sửa

  const selfId = initial?.id ?? null;
  const line = useMemo(
    () => groupLine(items, groupId, selfId),
    [items, groupId, selfId]
  );
  const cats = useMemo(() => groupCategories(items, groupId), [items, groupId]);
  const chosenCat: SheetCategory | null = newCat
    ? {
        label: newCat.label.trim().toLocaleUpperCase("vi"),
        zh: newCat.zh.trim(),
      }
    : cat;
  // Chọn chỗ đứng trong loại đang chọn (Loại mới / theo tên Nhóm: trong cả Nhóm).
  const scopeCat = newCat ? null : cat;

  // Mở form: món đang sửa giữ loại và chỗ cũ; món mới đứng cuối Nhóm.
  function open(openGroupId: string) {
    const startCat = initial ? categoryOf(initial.sheet) : null;
    const before = initial ? prevId(items, initial) : undefined;
    setCat(startCat);
    setNewCat(null);
    setCatError(null);
    setCatPicked(!!initial || groupCategories(items, openGroupId).length === 0);
    setOrigAfter(before);
    setAfter(
      before !== undefined
        ? before
        : defaultAfter(groupLine(items, openGroupId, null), startCat)
    );
  }

  function changeGroup(nextGroupId: string) {
    setCat(null);
    setNewCat(null);
    setCatPicked(groupCategories(items, nextGroupId).length === 0);
    setAfter(defaultAfter(groupLine(items, nextGroupId, selfId), null));
  }

  function pickCat(c: SheetCategory | null) {
    setCat(c);
    setNewCat(null);
    setCatPicked(true);
    setCatError(null);
    setAfter(defaultAfter(line, c));
  }

  function startNewCat() {
    setNewCat({ label: "", zh: "" });
    setCat(null);
    setCatPicked(true);
    setCatError(null);
    setAfter(defaultAfter(line, null));
  }

  // Báo lỗi lên form; true = hợp lệ.
  function validate(): boolean {
    const problem = !catPicked
      ? "Chọn loại cho món"
      : newCat && !chosenCat?.label
        ? "Nhập tên loại"
        : newCat &&
            cats.some(
              (c) => c.label.toLocaleUpperCase("vi") === chosenCat?.label
            )
          ? "Loại này đã có, chọn ở trên"
          : null;
    setCatError(problem);
    return problem === null;
  }

  // Chỉ gửi sheet/sort_order khi đổi, để không ghi đè dữ liệu in của món.
  function changes(): {
    sheet?: Tables<"items">["sheet"];
    sort_order?: number;
  } {
    const catChanged = !sameCategory(
      initial ? categoryOf(initial.sheet) : null,
      chosenCat
    );
    const moved =
      !initial || after !== origAfter || groupId !== initial.group_id;
    return {
      ...(catChanged ? { sheet: withCategory(initial?.sheet, chosenCat) } : {}),
      ...(moved ? { sort_order: sortOrderAfter(line, after) } : {}),
    };
  }

  return {
    cat,
    newCat,
    setNewCat,
    after,
    setAfter,
    catPicked,
    catError,
    setCatError,
    line,
    cats,
    scopeCat,
    open,
    changeGroup,
    pickCat,
    startNewCat,
    validate,
    changes,
  };
}

export function PlacementFields({
  place,
}: {
  place: ReturnType<typeof usePlacement>;
}) {
  const { newCat, line, scopeCat, after } = place;
  const spots = placeSpots(line, scopeCat);
  const startAfter = startOfCategoryAfter(line, scopeCat);
  return (
    <>
      <Text style={styles.label}>Loại trên tờ (cột LOẠI ở Xuất ảnh)</Text>
      <View style={styles.chipRow} accessibilityRole="radiogroup">
        {[
          { key: "", c: null as SheetCategory | null },
          ...place.cats.map((c) => ({ key: c.label, c })),
        ].map(({ key, c }) => (
          <Chip
            key={key}
            selected={place.catPicked && !newCat && sameCategory(place.cat, c)}
            label={
              c ? `${c.label}${c.zh ? ` · ${c.zh}` : ""}` : "Theo tên Nhóm"
            }
            onPress={() => place.pickCat(c)}
          />
        ))}
        <Chip
          selected={newCat !== null}
          label="+ Loại mới"
          onPress={place.startNewCat}
        />
      </View>
      {newCat && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Tên loại (vd. NƯỚC PHA CHẾ)"
            value={newCat.label}
            onChangeText={(t) => {
              place.setNewCat({ ...newCat, label: t });
              place.setCatError(null);
            }}
            autoCapitalize="characters"
            accessibilityLabel="Tên loại mới"
          />
          <TextInput
            style={styles.input}
            placeholder="Tên loại tiếng Trung"
            value={newCat.zh}
            onChangeText={(t) => place.setNewCat({ ...newCat, zh: t })}
            accessibilityLabel="Tên loại mới tiếng Trung"
          />
        </>
      )}
      {place.catError && <Text style={styles.error}>{place.catError}</Text>}

      {line.length > 0 && place.catPicked && (
        <>
          <Text style={styles.label}>Đứng sau món</Text>
          <View style={styles.chipRow} accessibilityRole="radiogroup">
            <Chip
              selected={after === startAfter}
              label={scopeCat ? "Đầu loại" : "Đầu Nhóm"}
              onPress={() => place.setAfter(startAfter)}
            />
            {spots.map((i) => (
              <Chip
                key={i.id}
                selected={after === i.id}
                label={i.name}
                onPress={() => place.setAfter(i.id)}
              />
            ))}
          </View>
        </>
      )}
    </>
  );
}

const styles = themedStyles((c: Palette) => ({
  label: { fontSize: 14, fontWeight: "600", color: c.ink, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: c.ink,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: c.surface,
  },
  chipSelected: {
    backgroundColor: c.accentDeep,
    borderColor: c.accentDeep,
  },
  chipText: { fontSize: 14, fontWeight: "600", color: c.ink },
  chipTextSelected: { color: c.onAccent },
  error: { color: c.red, fontSize: 13 },
}));
