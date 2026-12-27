import { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { Pressable } from "../ui/Pressable";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { confirmAction } from "../ui/confirm";
import { Loading } from "../ui/Loading";
import { Menu, type MenuItem } from "../ui/Menu";
import { PageHeader } from "../ui/PageHeader";
import { SheetRise } from "../ui/SheetRise";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";
import { SCRIM } from "../ui/overlay";
import { useOnline } from "../lib/useOnline";
import { listAllUsers, setAdmin, type SystemUser } from "../users/api";
import { useTheme } from "../theme/ThemeContext";
import { Glyph } from "../ui/icons";
import { splitSystemUsers, type RoleFilter } from "./systemUsers";
import { parseShifts, SHIFT_COUNT, shiftText } from "./shifts";
import {
  createBranch,
  deleteBranch,
  loadBranchSettings,
  moveMember,
  setOwner,
  updateBranch,
  type Branch,
} from "./api";

// Trang Hệ thống của Quản trị cấp cao: các Chi nhánh, tạo quán mới từ quán mẫu,
// Người dùng mọi quán (Chuyển quán, bổ nhiệm Quản trị quán).
export function SystemScreen({
  branches,
  currentUserId,
  onBranchesChanged,
}: {
  branches: Branch[];
  currentUserId: string;
  onBranchesChanged: () => Promise<void>;
}) {
  const online = useOnline();
  const wide = useWindowDimensions().width >= WIDE_LAYOUT;
  const [users, setUsers] = useState<SystemUser[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; msg: string } | null>(
    null
  );
  const [moveFor, setMoveFor] = useState<string | null>(null); // người đang mở chọn quán đích
  const [editFor, setEditFor] = useState<string | null>(null); // Chi nhánh đang mở form sửa
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchKey, setNewBranchKey] = useState(0); // làm mới form mỗi lần mở hộp nổi
  const [branchFilter, setBranchFilter] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const { palette } = useTheme();

  const reload = useCallback(async () => {
    setLoadError(null);
    const { data, error } = await listAllUsers();
    if (error) setLoadError(error);
    else setUsers(data ?? []);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const nameOf = (id: string) =>
    branches.find((b) => b.branch_id === id)?.branch_name ?? "(quán không rõ)";

  async function act(
    userId: string,
    run: () => Promise<{ error: string | null }>
  ) {
    setBusyId(userId);
    setRowError(null);
    const { error } = await run();
    if (error) setRowError({ id: userId, msg: error });
    setMoveFor(null);
    await reload();
    setBusyId(null);
  }

  function askOwner(u: SystemUser, owner: boolean) {
    confirmAction(
      owner
        ? {
            title: `Nâng ${u.email} lên Quản trị cấp cao?`,
            message:
              "Người này vào được mọi Chi nhánh, tạo Chi nhánh, Chuyển quán và nâng hoặc bỏ Quản trị cấp cao khác.",
            confirmText: "Nâng lên",
            onConfirm: () =>
              void act(u.user_id, () => setOwner(u.user_id, true)),
          }
        : {
            title: `Bỏ Quản trị cấp cao của ${u.email}?`,
            message: `Người này chỉ còn là ${u.is_admin ? "Quản trị quán" : "Nhân viên"} ở ${nameOf(u.branch_id)}.`,
            confirmText: "Bỏ Quản trị cấp cao",
            destructive: true,
            onConfirm: () =>
              void act(u.user_id, () => setOwner(u.user_id, false)),
          }
    );
  }

  function askMove(u: SystemUser, to: Branch) {
    confirmAction({
      title: `Chuyển ${u.email} sang ${to.branch_name}?`,
      message:
        "Người này thành Nhân viên ở quán mới (mất quyền Quản trị nếu có). Lịch sử ở lại quán cũ. Máy đang mở app sẽ bị đăng xuất để đăng nhập lại vào quán mới.",
      confirmText: "Chuyển quán",
      onConfirm: () =>
        void act(u.user_id, () => moveMember(u.user_id, to.branch_id)),
    });
  }

  const disabled = !online || busyId !== null;
  const counts = new Map<string, number>();
  for (const u of users ?? [])
    if (!u.is_owner)
      counts.set(u.branch_id, (counts.get(u.branch_id) ?? 0) + 1);

  const branchCard = (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Chi nhánh</Text>
      {branches.map((b) => (
        <View key={b.branch_id}>
          <View style={styles.branchRow}>
            <Text style={[styles.branchName, styles.grow]}>
              {b.branch_name}
            </Text>
            <Text style={styles.muted}>
              {users ? `${counts.get(b.branch_id) ?? 0} người` : ""}
            </Text>
            <Pressable
              style={[
                styles.smallButton,
                editFor === b.branch_id && styles.smallButtonOn,
              ]}
              onPress={() =>
                setEditFor(editFor === b.branch_id ? null : b.branch_id)
              }
              accessibilityRole="button"
              accessibilityLabel={`Sửa ${b.branch_name}`}
              aria-expanded={editFor === b.branch_id}
            >
              <Text style={styles.smallButtonText}>Sửa</Text>
            </Pressable>
          </View>
          {editFor === b.branch_id && (
            <EditBranchForm
              branch={b}
              memberCount={users ? (counts.get(b.branch_id) ?? 0) : null}
              disabled={!online}
              onClose={() => setEditFor(null)}
              onSaved={async () => {
                setEditFor(null);
                await onBranchesChanged();
              }}
            />
          )}
        </View>
      ))}
    </View>
  );

  let usersSection;
  if (loadError && !users) {
    usersSection = (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Người dùng mọi quán</Text>
        <View style={styles.center}>
          <Text style={styles.error}>{loadError}</Text>
          <Pressable
            style={styles.smallButton}
            onPress={reload}
            accessibilityRole="button"
          >
            <Text style={styles.smallButtonText}>Thử lại</Text>
          </Pressable>
        </View>
      </View>
    );
  } else if (!users) {
    usersSection = (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Người dùng mọi quán</Text>
        <View style={styles.center}>
          <Loading />
        </View>
      </View>
    );
  } else if (users.length === 0) {
    usersSection = (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Người dùng mọi quán</Text>
        <Text style={styles.muted}>
          Chưa có Người dùng nào. Tạo tài khoản ở trang Người dùng của từng
          quán.
        </Text>
      </View>
    );
  } else {
    const { owners, members } = splitSystemUsers(users, nameOf, {
      branch: branchFilter,
      role: roleFilter,
    });
    const renderUser = (u: SystemUser) => {
      const self = u.user_id === currentUserId;
      const targets = branches.filter((b) => b.branch_id !== u.branch_id);
      const menuItems: MenuItem[] = self
        ? []
        : [
            ...(u.is_locked
              ? []
              : [
                  {
                    key: "set_owner",
                    label: "Nâng lên Quản trị cấp cao",
                    onPress: () => askOwner(u, true),
                  },
                ]),
            {
              key: "set_admin",
              label: u.is_admin ? "Bỏ Quản trị quán" : "Cấp Quản trị quán",
              onPress: () =>
                void act(u.user_id, () => setAdmin(u.user_id, !u.is_admin)),
            },
            ...(targets.length > 0
              ? [
                  {
                    key: "move",
                    label: "Chuyển quán",
                    onPress: () =>
                      setMoveFor((prev) =>
                        prev === u.user_id ? null : u.user_id
                      ),
                  },
                ]
              : []),
          ];
      const menu =
        menuItems.length > 0 ? (
          <Menu
            items={menuItems}
            label={`Thao tác cho ${u.email}`}
            disabled={disabled}
          />
        ) : null;
      const roleBadges = (
        <View style={styles.badges}>
          {u.is_admin && <Text style={styles.badge}>Quản trị quán</Text>}
          {u.is_locked && (
            <Text style={[styles.badge, styles.badgeLocked]}>Đã khóa</Text>
          )}
        </View>
      );
      const err = rowError?.id === u.user_id && (
        <Text style={styles.error}>{rowError.msg}</Text>
      );
      const movePanel = moveFor === u.user_id && (
        <View style={styles.moveBox}>
          <Text style={styles.muted}>Chuyển sang:</Text>
          <View style={styles.actions}>
            {targets.map((b) => (
              <Pressable
                key={b.branch_id}
                style={[styles.smallButton, disabled && styles.disabled]}
                disabled={disabled}
                onPress={() => askMove(u, b)}
                accessibilityRole="button"
                accessibilityLabel={`Chuyển ${u.email} sang ${b.branch_name}`}
              >
                <Text style={styles.smallButtonText}>{b.branch_name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
      if (wide) {
        return (
          <View key={u.user_id} style={styles.trWide}>
            <View style={styles.colEmail}>
              <Text style={styles.email}>
                {u.email}
                {self ? <Text style={styles.mutedInline}> (bạn)</Text> : null}
              </Text>
              {err}
              {movePanel}
            </View>
            <View style={styles.colBranch}>
              <Text style={styles.muted}>{nameOf(u.branch_id)}</Text>
            </View>
            <View style={styles.colRole}>{roleBadges}</View>
            <View style={styles.colMenu}>{menu}</View>
          </View>
        );
      }
      return (
        <View key={u.user_id} style={styles.userRow}>
          <View style={styles.userInfo}>
            <Text style={styles.email}>
              {u.email}
              {self ? <Text style={styles.mutedInline}> (bạn)</Text> : null}
            </Text>
            <View style={styles.badges}>
              <Text style={styles.muted}>{nameOf(u.branch_id)}</Text>
              {u.is_admin && <Text style={styles.badge}>Quản trị quán</Text>}
              {u.is_locked && (
                <Text style={[styles.badge, styles.badgeLocked]}>Đã khóa</Text>
              )}
            </View>
            {err}
            {movePanel}
          </View>
          {menu}
        </View>
      );
    };

    const ownersCard = owners.length > 0 && (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quản trị cấp cao</Text>
        {owners.map((u) => (
          <View key={u.user_id} style={styles.ownerRow}>
            <View style={styles.grow}>
              <Text style={styles.email}>
                {u.email}
                {u.user_id === currentUserId ? (
                  <Text style={styles.mutedInline}> (bạn)</Text>
                ) : null}
              </Text>
              {rowError?.id === u.user_id && (
                <Text style={styles.error}>{rowError.msg}</Text>
              )}
            </View>
            {u.is_locked && (
              <Text style={[styles.badge, styles.badgeLocked]}>Đã khóa</Text>
            )}
            {u.user_id !== currentUserId && (
              <Menu
                items={[
                  {
                    key: "unset_owner",
                    label: "Bỏ Quản trị cấp cao",
                    danger: true,
                    onPress: () => askOwner(u, false),
                  },
                ]}
                label={`Thao tác cho ${u.email}`}
                disabled={!online || busyId !== null}
              />
            )}
          </View>
        ))}
      </View>
    );

    const branchItems: MenuItem[] = [
      {
        key: "all",
        label: "Tất cả Chi nhánh",
        selected: branchFilter === null,
        onPress: () => setBranchFilter(null),
      },
      ...branches.map((b) => ({
        key: b.branch_id,
        label: b.branch_name,
        selected: branchFilter === b.branch_id,
        onPress: () => setBranchFilter(b.branch_id),
      })),
    ];
    const roles: { key: RoleFilter; label: string }[] = [
      { key: "all", label: "Tất cả" },
      { key: "admin", label: "Quản trị quán" },
      { key: "staff", label: "Nhân viên" },
    ];
    const filters = (
      <View style={styles.filters}>
        <Menu
          items={branchItems}
          label="Lọc theo Chi nhánh"
          width={240}
          triggerStyle={styles.selectTrigger}
          trigger={
            <>
              <Text style={styles.selectText} numberOfLines={1}>
                Chi nhánh: {branchFilter ? nameOf(branchFilter) : "Tất cả"}
              </Text>
              <Glyph name="chevDown" color={palette.muted} size={16} />
            </>
          }
        />
        <View style={styles.segment} accessibilityRole="radiogroup">
          {roles.map((r, idx) => {
            const selected = roleFilter === r.key;
            return (
              <Pressable
                key={r.key}
                style={[
                  styles.segmentBtn,
                  idx > 0 && styles.segmentBtnBorder,
                  selected && styles.segmentBtnOn,
                ]}
                onPress={() => setRoleFilter(r.key)}
                accessibilityRole="radio"
                accessibilityLabel={`Vai trò: ${r.label}`}
                aria-checked={selected}
              >
                <Text
                  style={[styles.segmentText, selected && styles.segmentTextOn]}
                >
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
    const empty = members.length === 0 && (
      <Text style={[styles.muted, styles.emptyRow]}>
        {branchFilter === null && roleFilter === "all"
          ? "Chưa có Người dùng ở Chi nhánh nào."
          : "Không có ai khớp bộ lọc."}
      </Text>
    );
    const membersTitle = `Người dùng các Chi nhánh (${members.length})`;

    usersSection = (
      <>
        {ownersCard}
        {wide ? (
          <View style={styles.tableCard}>
            <View style={[styles.tableCardHead, styles.headWithFilters]}>
              <Text style={styles.cardTitle}>{membersTitle}</Text>
              {filters}
            </View>
            <View style={[styles.trWide, styles.thWide]}>
              <Text style={[styles.th, styles.colEmail]}>EMAIL</Text>
              <Text style={[styles.th, styles.colBranch]}>CHI NHÁNH</Text>
              <Text style={[styles.th, styles.colRole]}>VAI TRÒ</Text>
              <View style={styles.colMenu} />
            </View>
            {members.map(renderUser)}
            {empty}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{membersTitle}</Text>
            {filters}
            {members.map(renderUser)}
            {empty}
          </View>
        )}
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={wide ? styles.pageWide : styles.page}>
      <View style={styles.inner}>
        <PageHeader
          title="Hệ thống"
          sub={`${branches.length} Chi nhánh${users ? ` · ${users.length} Người dùng` : ""}`}
          right={
            <Pressable
              style={styles.addButton}
              onPress={() => {
                setNewBranchKey((k) => k + 1);
                setShowNewBranch(true);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.addButtonText}>+ Tạo Chi nhánh</Text>
            </Pressable>
          }
        />
        {!online && (
          <Text style={styles.error}>Mất mạng, chưa thay đổi được</Text>
        )}
        {branchCard}
        {usersSection}
      </View>
      <Modal
        visible={showNewBranch}
        animationType="fade"
        transparent
        onRequestClose={() => setShowNewBranch(false)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <SheetRise style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.cardTitle}>Tạo Chi nhánh</Text>
              <CloseButton onPress={() => setShowNewBranch(false)} />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <NewBranchForm
                key={newBranchKey}
                branches={branches}
                disabled={!online}
                onCreated={async () => {
                  await onBranchesChanged();
                  await reload();
                }}
              />
            </ScrollView>
          </SheetRise>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

function NewBranchForm({
  branches,
  disabled,
  onCreated,
}: {
  branches: Branch[];
  disabled: boolean;
  onCreated: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState(branches[0]?.branch_id ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const templateName =
    branches.find((b) => b.branch_id === template)?.branch_name ?? "";

  async function create() {
    setBusy(true);
    setMessage(null);
    const { error } = await createBranch(name.trim(), template);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error });
    setMessage({
      ok: true,
      text: `Đã tạo ${name.trim()}. Thêm Người dùng ở trang Người dùng của quán này.`,
    });
    setName("");
    await onCreated();
  }

  function submit() {
    if (!name.trim()) return setMessage({ ok: false, text: "Nhập tên quán" });
    confirmAction({
      title: `Tạo ${name.trim()} từ ${templateName}?`,
      message:
        "Chép Nhóm, Danh mục, quy cách, dữ liệu in và tên nhà cung cấp đã nhớ. Không chép tồn kho, đơn đặt, nhận hàng, Nhật ký. Chữ tiêu đề tờ xuất ảnh để trống, nhập bằng nút Sửa.",
      confirmText: "Tạo Chi nhánh",
      onConfirm: () => void create(),
    });
  }

  const off = disabled || busy;
  return (
    <View style={styles.form}>
      <Text style={styles.label}>Tên quán</Text>
      <TextInput
        style={styles.input}
        placeholder="Tên hiển thị của quán"
        accessibilityLabel="Tên quán mới"
        value={name}
        onChangeText={setName}
        maxLength={100}
      />
      <Text style={styles.label}>Chép Danh mục từ</Text>
      <View style={styles.actions} accessibilityRole="radiogroup">
        {branches.map((b) => (
          <Pressable
            key={b.branch_id}
            style={[
              styles.smallButton,
              template === b.branch_id && styles.smallButtonOn,
              off && styles.disabled,
            ]}
            disabled={off}
            onPress={() => setTemplate(b.branch_id)}
            accessibilityRole="radio"
            accessibilityLabel={`Chép Danh mục từ ${b.branch_name}`}
            aria-checked={template === b.branch_id}
            aria-disabled={off}
          >
            <Text style={styles.smallButtonText}>{b.branch_name}</Text>
          </Pressable>
        ))}
      </View>
      {message && (
        <Text style={message.ok ? styles.ok : styles.error}>
          {message.text}
        </Text>
      )}
      <Pressable
        style={[styles.button, off && styles.disabled]}
        disabled={off}
        onPress={submit}
        accessibilityRole="button"
        aria-disabled={off}
      >
        <Text style={styles.buttonText}>
          {busy ? "Đang tạo…" : "Tạo Chi nhánh"}
        </Text>
      </Pressable>
    </View>
  );
}

// Tên Chi nhánh, giờ 3 ca + chữ trên tờ xuất ảnh của quán này (riêng từng quán, không theo Danh mục gốc).
function EditBranchForm({
  branch,
  memberCount,
  disabled,
  onClose,
  onSaved,
}: {
  branch: Branch;
  memberCount: number | null; // null: chưa tải xong danh sách Người dùng
  disabled: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(branch.branch_name);
  const [title, setTitle] = useState("");
  const [orderZh, setOrderZh] = useState("");
  const [stockZh, setStockZh] = useState("");
  const [teaOutZh, setTeaOutZh] = useState("");
  const [teaStockZh, setTeaStockZh] = useState("");
  const [shifts, setShifts] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmName, setConfirmName] = useState("");

  useEffect(() => {
    let live = true; // đóng form khi đang tải thì bỏ kết quả
    void (async () => {
      const { sheet, shifts, error } = await loadBranchSettings(
        branch.branch_id
      );
      if (!live) return;
      if (error) return setError(error);
      setTitle(sheet.title ?? "");
      setOrderZh(sheet.order_zh ?? "");
      setStockZh(sheet.stock_zh ?? "");
      setTeaOutZh(sheet.tea_out_zh ?? "");
      setTeaStockZh(sheet.tea_stock_zh ?? "");
      setShifts(shifts.map(shiftText));
      setLoaded(true);
    })();
    return () => {
      live = false;
    };
  }, [branch.branch_id]);

  async function save() {
    if (!name.trim()) return setError("Nhập tên quán");
    const parsed = parseShifts(shifts);
    if ("error" in parsed) return setError(parsed.error);
    setBusy(true);
    setError(null);
    const res = await updateBranch(
      branch.branch_id,
      name.trim(),
      {
        title,
        order_zh: orderZh,
        stock_zh: stockZh,
        tea_out_zh: teaOutZh,
        tea_stock_zh: teaStockZh,
      },
      parsed.shifts
    );
    setBusy(false);
    if (res.error) return setError(res.error);
    await onSaved();
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const res = await deleteBranch(branch.branch_id, confirmName);
    setBusy(false);
    if (res.error) return setError(res.error);
    await onSaved();
  }

  // Xem trước đúng cách tờ ghép tiêu đề (src/orders/exportSheet.ts).
  const shownTitle = title.trim() || name.trim().toUpperCase();
  const off = disabled || busy || !loaded;
  const cannotDelete = off || confirmName !== branch.branch_name;
  const timeInput = (i: number, label: string) => (
    <TextInput
      style={[styles.input, styles.shiftInput]}
      value={shifts[i] ?? ""}
      onChangeText={(t) => setShifts((s) => s.map((v, j) => (j === i ? t : v)))}
      accessibilityLabel={label}
      maxLength={5}
      editable={!off}
    />
  );
  const field = (
    label: string,
    value: string,
    set: (t: string) => void,
    placeholder?: string
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        accessibilityLabel={label}
        maxLength={100}
        editable={!off}
      />
    </>
  );
  return (
    <View style={[styles.form, styles.editBox]}>
      {field("Tên quán", name, setName, "Tên hiển thị của quán")}
      <Text style={styles.label}>Giờ ca</Text>
      {Array.from({ length: SHIFT_COUNT }, (_, n) => (
        <View key={n} style={styles.shiftRow}>
          <Text style={styles.shiftName}>Ca {n + 1}</Text>
          {timeInput(n * 2, `Ca ${n + 1} bắt đầu`)}
          <Text style={styles.muted}>đến</Text>
          {timeInput(n * 2 + 1, `Ca ${n + 1} kết thúc`)}
        </View>
      ))}
      <Text style={styles.muted}>Giờ Việt Nam, ghi như 7h, 12:00, 23h30.</Text>
      {field(
        "Tiêu đề trên tờ",
        title,
        setTitle,
        `Để trống: ${name.trim().toUpperCase()}`
      )}
      {field("Chữ Trung tờ Đặt hàng", orderZh, setOrderZh)}
      {field("Chữ Trung tờ Tồn kho", stockZh, setStockZh)}
      {field("Chữ Trung phiếu Xuất trà", teaOutZh, setTeaOutZh)}
      {field("Chữ Trung phiếu Tồn trà", teaStockZh, setTeaStockZh)}
      <Text style={styles.muted}>
        {`ĐẶT HÀNG - ${shownTitle} ${orderZh.trim()}\nTỒN KHO MỖI NGÀY - ${shownTitle} ${stockZh.trim()}\nBẢNG XUẤT TRÀ MỖI NGÀY ${shownTitle} ${teaOutZh.trim()}\nBẢNG TỒN TRÀ MỖI NGÀY ${shownTitle} ${teaStockZh.trim()}`}
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.actions}>
        <Pressable
          style={[styles.button, styles.grow, off && styles.disabled]}
          disabled={off}
          onPress={() => void save()}
          accessibilityRole="button"
          aria-disabled={off}
        >
          <Text style={styles.buttonText}>{busy ? "Đang lưu…" : "Lưu"}</Text>
        </Pressable>
        <Pressable
          style={styles.smallButton}
          onPress={onClose}
          accessibilityRole="button"
        >
          <Text style={styles.smallButtonText}>Hủy</Text>
        </Pressable>
      </View>
      <View style={styles.deleteBox}>
        <Text style={styles.label}>Xóa Chi nhánh</Text>
        {memberCount !== 0 ? (
          <Text style={styles.muted}>
            {memberCount === null
              ? "Đang đếm Người dùng của quán…"
              : `Quán còn ${memberCount} người. Chuyển quán hoặc xóa họ trước rồi mới xóa được quán.`}
          </Text>
        ) : (
          <>
            <Text style={styles.muted}>
              {`Xóa hết Danh mục, sổ kho, đơn, nhận hàng, Bàn giao ca và Nhật ký của quán. Không hoàn lại được. Gõ "${branch.branch_name}" để xác nhận.`}
            </Text>
            <TextInput
              style={styles.input}
              value={confirmName}
              onChangeText={setConfirmName}
              placeholder={branch.branch_name}
              accessibilityLabel="Gõ tên quán để xác nhận xóa"
              maxLength={100}
              editable={!off}
            />
            <Pressable
              style={[styles.dangerButton, cannotDelete && styles.disabled]}
              disabled={cannotDelete}
              onPress={() => void remove()}
              accessibilityRole="button"
              aria-disabled={cannotDelete}
            >
              <Text style={styles.buttonText}>
                {busy ? "Đang xóa…" : "Xóa Chi nhánh"}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { padding: 16 },
  pageWide: { padding: 24 },
  inner: { width: "100%", maxWidth: 1200, alignSelf: "center", gap: 16 },
  grow: { flex: 1 },
  addButton: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonText: { color: c.onAccent, fontSize: 15, fontWeight: "600" },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  tableCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    overflow: "hidden",
  },
  tableCardHead: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  trWide: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  thWide: { minHeight: 40, backgroundColor: c.accentSoft },
  th: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: c.muted },
  colEmail: { flex: 3, minWidth: 200 },
  colBranch: { flex: 1.5, minWidth: 110 },
  colRole: { flex: 2, minWidth: 140 },
  colMenu: { width: 52, alignItems: "flex-end" },
  cardTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  branchRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  branchName: { fontSize: 16, fontWeight: "600", color: c.ink },
  editBox: { paddingVertical: 12 },
  shiftRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  shiftName: { width: 40, fontSize: 15, color: c.ink },
  shiftInput: { width: 84, textAlign: "center" },
  muted: { color: c.muted, fontSize: 14 },
  mutedInline: { color: c.muted, fontWeight: "400" },
  center: { alignItems: "center", gap: 12, paddingVertical: 24 },
  userRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  userInfo: { flex: 1, gap: 4 },
  ownerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  headWithFilters: { gap: 10 },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  selectTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  selectText: { fontSize: 14, fontWeight: "500", color: c.ink, maxWidth: 200 },
  segment: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
    overflow: "hidden",
  },
  segmentBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentBtnBorder: { borderLeftWidth: 1, borderLeftColor: c.line },
  segmentBtnOn: { backgroundColor: c.accentSoft },
  segmentText: { fontSize: 14, color: c.ink },
  segmentTextOn: { color: c.accentDeep, fontWeight: "700" },
  emptyRow: { paddingHorizontal: 16, paddingVertical: 14 },
  email: { fontSize: 16, fontWeight: "600", color: c.ink },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    backgroundColor: c.accentSoft,
    color: c.accentDeep,
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  badgeLocked: { backgroundColor: c.redSoft, color: c.red },
  moveBox: { gap: 6, marginTop: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  smallButton: {
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: "center",
  },
  smallButtonOn: { backgroundColor: c.accentSoft },
  smallButtonText: { color: c.accentDeep, fontWeight: "600" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: SCRIM,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "90%",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  form: { gap: 10 },
  label: { fontSize: 14, fontWeight: "600", color: c.ink },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  buttonText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  deleteBox: {
    gap: 8,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  dangerButton: {
    backgroundColor: c.red,
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  error: { color: c.red },
  ok: { color: c.accentDeep },
}));
