import * as MediaLibrary from "expo-media-library/legacy";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { loadBranchSettings } from "../branches/api";
import { loadCatalog } from "../catalog/api";
import { compareGroups, compareItems } from "../catalog/sections";
import type { Tables } from "../lib/database.types";
import { debounce } from "../lib/debounce";
import { omitKeys } from "../lib/omitKeys";
import { subscribeTables } from "../lib/subscribeTables";
import { useOnline } from "../lib/useOnline";
import { useSaveGuard } from "../lib/useSaveGuard";
import { loadMovements } from "../stock/api";
import { formatDate, parseShortDate } from "../stock/date";
import { checkedSince, localDate } from "../stock/ledger";
import { round4 } from "../stock/qty";
import { useTheme } from "../theme/ThemeContext";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { Glyph } from "../ui/icons";
import { Loading } from "../ui/Loading";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";
import { loadTeaOut, saveTeaOut } from "./api";
import { renderTeaDataUri } from "./sheetCanvas";
import { teaLayout, teaSheetModel } from "./teaLayout";
import { TeaPaper } from "./TeaPaper";
import {
  isTea,
  mfgText,
  teaDates,
  teaDay,
  teaOutAuto,
  teaPayload,
  teaPrefill,
  teaSlot,
  teaStock,
  undatedTeas,
  type TeaQty,
  type TeaSlot,
} from "./teaSheet";
import { imageFileName } from "./webImage";
import { WebShots, type Shot } from "./WebShots";

type Props = { branchId: string; branchName: string };
type Data = {
  groups: Tables<"item_groups">[];
  items: Tables<"items">[];
  movements: Tables<"stock_movements">[];
  sheet: unknown;
  shifts: string[];
  saved: Awaited<ReturnType<typeof loadTeaOut>>;
};
type TeaRow = TeaQty & { typed?: string };
type Draft = { lines: TeaRow[]; base: string };

const SLOT_NAME: Record<TeaSlot, string> = { ca12: "Ca 1+2", ca3: "Ca 3" };
const DAY_MS = 24 * 60 * 60 * 1000;

const dayAgo = (days: number) =>
  localDate(new Date(Date.now() - days * DAY_MS).toISOString());

const dayBefore = (day: string) =>
  localDate(new Date(Date.parse(day) - DAY_MS).toISOString());

const shortDate = (iso: string) => formatDate(iso).slice(0, 5);

const signature = (lines: TeaQty[]) =>
  lines
    .map((l) => `${l.item_id} ${l.mfg_date} ${l.qty}`)
    .sort()
    .join("|");

export function TeaExport({ branchId, branchName }: Props) {
  const { palette } = useTheme();
  const online = useOnline();
  const { saving, runSave } = useSaveGuard(online);
  const { width: screenW } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<"out" | "stock">("out");
  const [back, setBack] = useState<0 | 1>(0);
  const [picked, setPicked] = useState<TeaSlot | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [anchor, setAnchor] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [editingDay, setEditingDay] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [shots, setShots] = useState<Shot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [covered, setCovered] = useState(0);
  const box = useRef<ComponentRef<typeof View>>(null);
  const shot = useRef<ComponentRef<typeof View>>(null);

  const load = useCallback(async () => {
    try {
      const [catalog, movements, settings, saved] = await Promise.all([
        loadCatalog(branchId),
        loadMovements(branchId),
        loadBranchSettings(branchId),
        loadTeaOut(branchId, dayAgo(1)),
      ]);
      if (settings.error) throw new Error(settings.error);
      setData({
        groups: [...catalog.groups].sort(compareGroups),
        items: catalog.items,
        movements,
        sheet: settings.sheet,
        shifts: settings.shifts,
        saved,
      });
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    }
  }, [branchId]);

  useEffect(() => {
    void load();
    const reload = debounce(() => void load());
    const off = subscribeTables(
      "tea",
      branchId,
      ["tea_out_lines", "stock_movements"],
      reload
    );
    return () => {
      reload.cancel();
      off();
    };
  }, [branchId, load]);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", (e) =>
      box.current?.measureInWindow((_x, y, _width, height) =>
        setCovered(Math.max(0, y + height - e.endCoordinates.screenY))
      )
    );
    const hidden = Keyboard.addListener("keyboardDidHide", () => setCovered(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  if (!data)
    return error ? (
      <View style={styles.center}>
        <Text style={styles.error}>Không tải được dữ liệu.</Text>
        <Pressable
          style={styles.primary}
          onPress={() => void load()}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>Thử lại</Text>
        </Pressable>
      </View>
    ) : (
      <Loading />
    );

  const groupAt = new Map(data.groups.map((g, i) => [g.id, i]));
  const teas = data.items
    .filter((i) => isTea(i) && !i.is_hidden)
    .sort(
      (a, b) =>
        (groupAt.get(a.group_id) ?? 0) - (groupAt.get(b.group_id) ?? 0) ||
        compareItems(a, b)
    );
  if (teas.length === 0)
    return (
      <View style={styles.center}>
        <Text style={styles.note}>Quán chưa có món nào trong phiếu trà.</Text>
      </View>
    );

  const ids = teas.map((t) => t.id);
  const now = new Date().toISOString();
  const today =
    anchor !== null && Object.keys(drafts).length > 0 ? anchor : dayAgo(0);
  const day =
    tab === "stock" ? dayAgo(0) : back === 0 ? today : dayBefore(today);
  const saved = data.saved.filter((s) => s.day === day);
  const out = teaDay(data.movements, saved, ids, day, data.shifts);
  const slot = picked ?? teaSlot(now, data.shifts);
  const key = `${day}:${slot}`;
  const draft = drafts[key];
  const prefill = teaPrefill(out, slot);
  const base = signature(prefill);
  const overwritten = draft !== undefined && draft.base !== base;
  const source = draft?.lines ?? prefill;
  const rows = teas.map((item) => {
    const dates = teaDates(data.movements, item.id, day);
    const own = source.filter((l) => l.item_id === item.id);
    const lines: TeaRow[] =
      own.length > 0
        ? own
        : [{ item_id: item.id, mfg_date: dates[0] ?? null, qty: 0 }];
    return { item, lines, dates };
  });
  const parseMfg = (text: string) =>
    parseShortDate(text, new Date(`${day}T12:00:00`));
  const all = rows.flatMap((r) => r.lines);
  const dirty = Object.keys(drafts).some((k) => k.startsWith(`${day}:`));
  const nameOf = (id: string) => data.items.find((i) => i.id === id)?.name;
  const undated = (out.source === "missing" ? [] : out.lines)
    .filter((l) => l.mfg_date === null)
    .map((l) => `${nameOf(l.item_id)} (${SLOT_NAME[l.slot]})`);
  const form =
    tab === "out" &&
    (out.source !== "auto" ||
      editingDay === day ||
      undated.length > 0 ||
      out.uncounted.length > 0);
  const unchecked = teas.filter(
    (t) => !checkedSince(data.movements, now).has(t.id)
  );
  const blocked =
    tab === "stock"
      ? unchecked.length > 0
        ? `Chưa Kiểm kho từ 7h sáng: ${unchecked.map((t) => t.name).join(", ")}.`
        : null
      : dirty
        ? "Lưu số đang sửa rồi mới xem được ảnh."
        : out.source === "missing" || out.lines.length === 0
          ? "Chưa có số đã lưu để làm ảnh."
          : undated.length > 0
            ? "Chưa đủ Ngày sản xuất để làm ảnh."
            : out.uncounted.length > 0
              ? "Xem lại Ca 3 rồi bấm Lưu mới làm được ảnh."
              : null;
  const status =
    undated.length > 0
      ? `Chưa có Ngày sản xuất: ${undated.join(", ")}. Nhập ngày rồi bấm Lưu.`
      : out.source === "auto"
        ? "Lấy tự động từ Ghi dùng, đủ cả hai ca."
        : out.source === "manual"
          ? out.missing.length === 0
            ? "Đủ cả hai ca."
            : `Còn thiếu ${out.missing.map((s) => SLOT_NAME[s]).join(", ")}.`
          : `Ghi dùng trà chưa đủ (thiếu ${out.missing.map((s) => SLOT_NAME[s]).join(", ")}). Nhập tay rồi bấm Lưu.`;

  const uncounted =
    out.uncounted.length > 0
      ? `Kiểm kho thiếu so với sổ: ${out.uncounted.map((l) => `${nameOf(l.item_id)} ${l.qty}`).join(", ")}. Đã điền vào Ca 3, xem lại rồi bấm Lưu.`
      : null;

  const model = teaSheetModel({
    kind: tab,
    branchName,
    branchSheet: data.sheet,
    items: teas,
    catalog: data.items,
    date: formatDate(day),
    lines: out.lines,
    stock: tab === "stock" ? teaStock(data.movements, ids) : [],
  });

  const edit = (change: (lines: TeaRow[]) => TeaRow[]) => {
    if (saving) return;
    setMessage(null);
    setAnchor(today);
    setPicked(slot);
    setDrafts((d) => ({
      ...d,
      [key]: { lines: change(all), base: d[key]?.base ?? base },
    }));
  };

  const handleSave = () => {
    const missing = undatedTeas(all);
    if (missing.length > 0) {
      setMessage(`Chưa có Ngày sản xuất: ${missing.map(nameOf).join(", ")}.`);
      return;
    }
    return runSave(async () => {
      const lines = teaPayload(all);
      const failure = await saveTeaOut(branchId, day, slot, lines);
      if (failure) {
        setMessage(failure);
        return;
      }
      if (!(await load())) {
        setMessage(
          "Đã lưu nhưng chưa tải lại được. Kiểm mạng rồi bấm Lưu lại."
        );
        return;
      }
      setDrafts((d) => omitKeys(d, [key]));
      setPicking(null);
      setMessage(
        lines.length > 0
          ? `Đã lưu ${SLOT_NAME[slot]}.`
          : teaOutAuto(data.movements, ids, day, data.shifts).some(
                (l) => l.slot === slot
              )
            ? `Phiếu không ghi được ca toàn số 0: ${SLOT_NAME[slot]} vẫn lấy số từ Ghi dùng.`
            : `Đã để trống ${SLOT_NAME[slot]}.`
      );
    });
  };

  const saveImage = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const name = imageFileName(
      "Phiếu",
      tab === "out" ? "Xuất trà" : "Tồn trà",
      formatDate(day)
    );
    try {
      if (Platform.OS === "web") {
        setShots([{ name, uri: renderTeaDataUri(teaLayout(model, 1240)) }]);
        return;
      }
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        setMessage("Cần cho phép lưu ảnh vào Thư viện.");
        return;
      }
      await MediaLibrary.saveToLibraryAsync(
        await captureRef(shot, {
          format: "png",
          quality: 1,
          width: 1240,
          height: 1754,
          result: "tmpfile",
        })
      );
      setMessage("Đã lưu ảnh vào Thư viện.");
    } catch {
      setMessage("Không lưu được ảnh. Kiểm tra quyền Thư viện rồi thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const previewButton = (main: boolean) => (
    <Pressable
      style={[
        main ? styles.primary : [styles.secondary, styles.grow],
        blocked && styles.off,
      ]}
      disabled={blocked !== null}
      onPress={() => {
        setMessage(null);
        setPreview(true);
      }}
      accessibilityRole="button"
    >
      <Text style={main ? styles.primaryText : styles.secondaryText}>
        Xem ảnh phiếu
      </Text>
    </Pressable>
  );

  return (
    <View ref={box} style={[styles.container, { paddingBottom: covered }]}>
      <ScrollView
        contentContainerStyle={styles.pad}
        keyboardShouldPersistTaps="handled"
      >
        <Segment
          value={tab}
          options={[
            ["out", "Xuất trà"],
            ["stock", "Tồn trà"],
          ]}
          onChange={(v) => {
            setTab(v);
            setMessage(null);
          }}
        />
        {tab === "stock" ? (
          <Text style={styles.note}>
            {blocked ?? "Đã Kiểm kho đủ trà. Số lấy theo Tồn kho hiện tại."}
          </Text>
        ) : (
          <>
            <Segment
              value={back === 0 ? "0" : "1"}
              options={[
                ["0", `Hôm nay ${shortDate(today)}`],
                ["1", `Hôm qua ${shortDate(dayBefore(today))}`],
              ]}
              onChange={(v) => {
                setBack(v === "0" ? 0 : 1);
                setPicking(null);
                setMessage(null);
              }}
            />
            <Text style={styles.note}>{status}</Text>
            {uncounted ? <Text style={styles.warn}>{uncounted}</Text> : null}
          </>
        )}
        {form ? (
          <>
            <Segment
              value={slot}
              options={(["ca12", "ca3"] as const).map((s) => [
                s,
                `${SLOT_NAME[s]} · ${saved.some((l) => l.slot === s) ? "đã lưu" : "chưa lưu"}`,
              ])}
              onChange={(v) => {
                setPicked(v);
                setPicking(null);
                setMessage(null);
              }}
            />
            {rows.map(({ item, lines, dates }) => (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowHead}>
                  <Text style={[styles.name, styles.grow]}>
                    {item.name} <Text style={styles.unit}>({item.unit})</Text>
                  </Text>
                  {lines.length < 2 ? (
                    <Pressable
                      style={styles.add}
                      onPress={() =>
                        edit((list) => [
                          ...list,
                          {
                            item_id: item.id,
                            mfg_date:
                              dates.find((d) => d !== lines[0].mfg_date) ??
                              null,
                            qty: 0,
                          },
                        ])
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Thêm Ngày sản xuất khác cho ${item.name}`}
                    >
                      <Text style={styles.addText}>+ Ngày khác</Text>
                    </Pressable>
                  ) : null}
                </View>
                {lines.map((line, n) => {
                  const id = `${item.id}:${n}`;
                  const typedResult = line.typed ? parseMfg(line.typed) : null;
                  const mfg = line.mfg_date ? mfgText(line.mfg_date, day) : "";
                  const note =
                    typedResult && !typedResult.ok ? (
                      <Text style={styles.error}>
                        {back === 1
                          ? "Ngày không đúng hoặc sau ngày của phiếu"
                          : typedResult.error}
                      </Text>
                    ) : typedResult && mfg.length > 5 ? (
                      <Text style={styles.warn}>Hiểu là ngày {mfg}</Text>
                    ) : null;
                  const quick = picking === id ? dates : [];
                  const change = (patch: Partial<TeaRow>) =>
                    edit((list) =>
                      list.map((l) => (l === line ? { ...l, ...patch } : l))
                    );
                  return (
                    <View key={id} style={styles.line}>
                      {note || quick.length > 0 ? (
                        <View style={styles.chips}>
                          {quick.map((date) => (
                            <Pressable
                              key={date}
                              style={[
                                styles.chip,
                                date === line.mfg_date && styles.on,
                              ]}
                              onPress={() => {
                                Keyboard.dismiss();
                                change({ mfg_date: date, typed: undefined });
                                setPicking(null);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={`Chọn ${mfgText(date, day)}`}
                              aria-selected={date === line.mfg_date}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  date === line.mfg_date && styles.onText,
                                ]}
                              >
                                {mfgText(date, day)}
                              </Text>
                            </Pressable>
                          ))}
                          {note}
                        </View>
                      ) : null}
                      <View style={styles.lineTop}>
                        <View style={styles.stepper}>
                          <Pressable
                            style={[styles.step, line.qty <= 0 && styles.off]}
                            disabled={line.qty <= 0}
                            onPress={() =>
                              change({ qty: Math.max(0, round4(line.qty - 1)) })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Bớt 1 ${item.name}`}
                          >
                            <Glyph
                              name="minus"
                              color={palette.accentDeep}
                              size={22}
                            />
                          </Pressable>
                          <Text style={styles.qty}>
                            {String(line.qty).replace(".", ",")}
                          </Text>
                          <Pressable
                            style={styles.step}
                            onPress={() =>
                              change({ qty: round4(line.qty + 1) })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Thêm 1 ${item.name}`}
                          >
                            <Glyph
                              name="plus"
                              color={palette.accentDeep}
                              size={22}
                            />
                          </Pressable>
                        </View>
                        <TextInput
                          style={styles.date}
                          placeholder="NSX dd/mm"
                          placeholderTextColor={palette.muted}
                          accessibilityLabel={`Ngày sản xuất ${item.name}`}
                          value={line.typed ?? mfg}
                          maxLength={10}
                          selectTextOnFocus
                          editable={!saving}
                          onFocus={() => setPicking(id)}
                          onChangeText={(text) => {
                            const parsed = parseMfg(text);
                            change({
                              typed: text,
                              mfg_date: parsed.ok ? parsed.value : null,
                            });
                          }}
                          onBlur={() => {
                            if (line.typed && line.mfg_date)
                              change({ typed: undefined });
                          }}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {message && !preview ? (
          <Text style={styles.note} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        {form ? (
          <>
            {overwritten ? (
              <View style={styles.warnBox}>
                <Text style={styles.warn}>
                  Số của ca này vừa đổi (máy khác lưu, hoặc có Ghi dùng mới).
                  Bấm Lưu sẽ giữ số đang gõ.
                </Text>
                <Pressable
                  style={styles.secondary}
                  onPress={() => setDrafts((d) => omitKeys(d, [key]))}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryText}>
                    Bỏ số đang gõ, xem số mới
                  </Text>
                </Pressable>
              </View>
            ) : draft ? (
              <Text style={styles.warn}>
                Có số chưa lưu. Lưu rồi mới xem được ảnh.
              </Text>
            ) : dirty ? (
              <Text style={styles.warn}>
                Ca kia còn số chưa lưu. Lưu ca đó rồi mới xem được ảnh.
              </Text>
            ) : !saved.some((l) => l.slot === slot) &&
              all.some((l) => l.qty > 0) ? (
              <Text style={styles.warn}>
                Số điền sẵn, chưa lưu. Kiểm lại rồi bấm Lưu.
              </Text>
            ) : null}
            <View style={styles.footerRow}>
              {previewButton(false)}
              <Pressable
                style={[
                  styles.primary,
                  styles.grow,
                  (saving || !online) && styles.off,
                ]}
                disabled={saving || !online}
                onPress={() => void handleSave()}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>
                  {saving ? "Đang lưu…" : `Lưu ${SLOT_NAME[slot]}`}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            {previewButton(true)}
            {tab === "out" ? (
              <Pressable
                style={styles.secondary}
                onPress={() => setEditingDay(day)}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryText}>Sửa tay</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      <Modal
        visible={preview}
        animationType="slide"
        onRequestClose={() => setPreview(false)}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <View
          style={[
            styles.modal,
            { paddingTop: top + 12, paddingBottom: bottom },
          ]}
        >
          <View style={styles.modalHead}>
            <CloseButton onPress={() => setPreview(false)} />
          </View>
          <ScrollView contentContainerStyle={styles.paperWrap}>
            <TeaPaper
              shotRef={shot}
              sheet={model}
              width={Math.min(screenW - 24, 560)}
            />
          </ScrollView>
          <View style={styles.footer}>
            {message ? <Text style={styles.note}>{message}</Text> : null}
            <Pressable
              style={styles.primary}
              onPress={() => void saveImage()}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>
                {busy ? "Đang lưu…" : "Lưu ảnh"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <WebShots shots={shots} onClose={() => setShots(null)} />
    </View>
  );
}

function Segment<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          style={[styles.seg, value === key && styles.on]}
          onPress={() => onChange(key)}
          accessibilityRole="tab"
          aria-selected={value === key}
        >
          <Text style={[styles.segText, value === key && styles.onText]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  pad: { padding: 16, gap: 10, paddingBottom: 24 },
  segment: { flexDirection: "row", gap: 8 },
  seg: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    borderRadius: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segText: {
    fontSize: 14,
    fontWeight: "600",
    color: c.ink,
    textAlign: "center",
  },
  on: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  onText: { color: c.onAccent },
  note: { fontSize: 14, color: c.muted, textAlign: "center" },
  error: { color: c.red, fontSize: 14, textAlign: "center" },
  warnBox: { gap: 8 },
  warn: { color: c.amber, fontSize: 14, textAlign: "center" },
  row: {
    padding: 10,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    backgroundColor: c.surface,
    gap: 6,
  },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 16, fontWeight: "600", color: c.ink },
  unit: { fontSize: 14, fontWeight: "400", color: c.muted },
  line: { gap: 8 },
  lineTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    backgroundColor: c.accentSoft,
    overflow: "hidden",
  },
  step: {
    width: 52,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: {
    minWidth: 40,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
    fontVariant: ["tabular-nums"],
  },
  date: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    textAlign: "center",
    fontSize: 16,
    color: c.ink,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  chip: {
    minHeight: 48,
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.accentDeep,
    backgroundColor: c.accentSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  chipText: { fontSize: 15, color: c.ink },
  add: {
    minHeight: 48,
    marginVertical: -12,
    paddingHorizontal: 4,
    justifyContent: "center",
  },
  addText: { fontSize: 14, fontWeight: "600", color: c.accentDeep },
  footer: {
    padding: 16,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  footerRow: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  primary: {
    backgroundColor: c.accentDeep,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  primaryText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  secondary: {
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  secondaryText: { color: c.accentDeep, fontSize: 15, fontWeight: "600" },
  off: { opacity: 0.5 },
  modal: { flex: 1, backgroundColor: c.bg },
  modalHead: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 8,
  },
  paperWrap: { alignItems: "center", paddingVertical: 12 },
}));
