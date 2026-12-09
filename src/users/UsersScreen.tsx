import { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  Switch,
  useWindowDimensions,
  View,
} from "react-native";
import { Pressable } from "../ui/Pressable";
import { TextInput } from "../ui/TextInput";
import { switchTrack, themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { PageHeader } from "../ui/PageHeader";
import { Text } from "../ui/Text";
import { WIDE_LAYOUT } from "../navigation/adminWeb";
import { CloseButton } from "../ui/CloseButton";
import { Loading } from "../ui/Loading";
import { Menu, type MenuItem } from "../ui/Menu";
import { SheetRise } from "../ui/SheetRise";
import { confirmAction } from "../ui/confirm";
import { SCRIM } from "../ui/overlay";
import {
  validateNewUser,
  validatePassword,
  type CallerRole,
} from "../../supabase/functions/admin-users/logic.ts";
import { useOnline } from "../lib/useOnline";
import {
  createUser,
  listUsers,
  resetPassword,
  setAdmin,
  setLocked,
  type ManagedUser,
} from "./api";
import { userActions } from "./userActions";

export function UsersScreen({
  branchId,
  currentUserId,
  role,
}: {
  branchId: string;
  currentUserId: string;
  role: CallerRole;
}) {
  const online = useOnline();
  const wide = useWindowDimensions().width >= WIDE_LAYOUT;
  const [users, setUsers] = useState<ManagedUser[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; msg: string } | null>(
    null
  );
  const [resetFor, setResetFor] = useState<string | null>(null); // người đang mở ô đặt lại mật khẩu
  const [showAdd, setShowAdd] = useState(false);
  const [addKey, setAddKey] = useState(0); // làm mới form mỗi lần mở hộp nổi

  const reload = useCallback(async () => {
    setLoadError(null);
    const { data, error } = await listUsers(branchId);
    if (error) setLoadError(error);
    else setUsers(data ?? []);
  }, [branchId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function act(
    userId: string,
    run: () => Promise<{ error: string | null }>
  ) {
    setBusyId(userId);
    setRowError(null);
    const { error } = await run();
    if (error) setRowError({ id: userId, msg: error });
    await reload();
    setBusyId(null);
  }

  if (loadError && !users) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{loadError}</Text>
        <Pressable
          style={styles.button}
          onPress={reload}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>Thử lại</Text>
        </Pressable>
      </View>
    );
  }
  if (!users) {
    return (
      <View style={styles.center}>
        <Loading />
      </View>
    );
  }

  const disabled = !online || busyId !== null;
  const addButton = (
    <Pressable
      style={styles.addButton}
      onPress={() => {
        setAddKey((k) => k + 1);
        setShowAdd(true);
      }}
      accessibilityRole="button"
    >
      <Text style={styles.addButtonText}>+ Thêm người dùng</Text>
    </Pressable>
  );

  const buildMenu = (u: ManagedUser) => {
    const allowed = userActions(role, u, currentUserId);
    if (allowed.length === 0) return null;
    const items: MenuItem[] = allowed.map((action) => {
      if (action === "reset_password") {
        return {
          key: action,
          label: "Đặt lại mật khẩu",
          onPress: () =>
            setResetFor((prev) => (prev === u.user_id ? null : u.user_id)),
        };
      }
      if (action === "set_admin") {
        return {
          key: action,
          label: u.is_admin ? "Bỏ Quản trị quán" : "Cấp Quản trị quán",
          onPress: () =>
            void act(u.user_id, () => setAdmin(u.user_id, !u.is_admin)),
        };
      }
      if (u.is_locked) {
        return {
          key: action,
          label: "Mở khóa",
          divider: true,
          onPress: () => void act(u.user_id, () => setLocked(u.user_id, false)),
        };
      }
      return {
        key: action,
        label: "Khóa tài khoản",
        danger: true,
        divider: true,
        onPress: () =>
          confirmAction({
            title: `Khóa ${u.email}?`,
            message:
              "Người này bị đăng xuất và không vào app được cho tới khi mở khóa.",
            confirmText: "Khóa",
            destructive: true,
            onConfirm: () =>
              void act(u.user_id, () => setLocked(u.user_id, true)),
          }),
      };
    });
    return (
      <Menu
        items={items}
        label={`Thao tác cho ${u.email}`}
        disabled={disabled}
      />
    );
  };

  const rows = users.map((u) => {
    const self = u.user_id === currentUserId;
    const menu = buildMenu(u);
    const roleContent =
      u.is_owner || u.is_admin ? (
        <View style={styles.badges}>
          {u.is_owner && <Text style={styles.badge}>Cấp cao</Text>}
          {u.is_admin && <Text style={styles.badge}>Quản trị quán</Text>}
        </View>
      ) : (
        <Text style={styles.mutedText}>Nhân viên</Text>
      );
    const statusContent = u.is_locked ? (
      <View style={styles.badges}>
        <Text style={[styles.badge, styles.badgeLocked]}>Đã khóa</Text>
      </View>
    ) : (
      <Text style={styles.mutedText}>Hoạt động</Text>
    );
    const err = rowError?.id === u.user_id && (
      <Text style={styles.error}>{rowError.msg}</Text>
    );
    const resetForm = resetFor === u.user_id && (
      <ResetPasswordForm
        userId={u.user_id}
        email={u.email}
        disabled={!online}
        onClose={() => setResetFor(null)}
      />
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
            {resetForm}
          </View>
          <View style={styles.colRole}>{roleContent}</View>
          <View style={styles.colStatus}>{statusContent}</View>
          <View style={styles.colMenu}>{menu}</View>
        </View>
      );
    }
    return (
      <View key={u.user_id} style={styles.mobileCard}>
        <View style={styles.mobileTop}>
          <View style={styles.mobileInfo}>
            <Text style={styles.email}>
              {u.email}
              {self ? <Text style={styles.mutedInline}> (bạn)</Text> : null}
            </Text>
            <View style={styles.badges}>
              {u.is_owner && <Text style={styles.badge}>Cấp cao</Text>}
              {u.is_admin && <Text style={styles.badge}>Quản trị quán</Text>}
              {!u.is_owner && !u.is_admin && (
                <Text style={styles.mutedText}>Nhân viên</Text>
              )}
              {u.is_locked && (
                <Text style={[styles.badge, styles.badgeLocked]}>Đã khóa</Text>
              )}
            </View>
          </View>
          {menu}
        </View>
        {err}
        {resetForm}
      </View>
    );
  });

  const empty = users.length === 0 && (
    <Text style={styles.emptyText}>Chi nhánh này chưa có Người dùng.</Text>
  );

  const modal = (
    <Modal
      visible={showAdd}
      animationType="fade"
      transparent
      onRequestClose={() => setShowAdd(false)}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
        <SheetRise style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.title}>Thêm người dùng</Text>
            <CloseButton onPress={() => setShowAdd(false)} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <NewUserForm
              key={addKey}
              disabled={!online}
              onCreated={reload}
              branchId={branchId}
              allowAdmin={role === "owner"}
            />
          </ScrollView>
        </SheetRise>
      </KeyboardAvoidingView>
    </Modal>
  );

  if (!wide) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <PageHeader
          title="Người dùng"
          sub={`${users.length} tài khoản`}
          right={addButton}
        />
        {!online && (
          <Text style={styles.error}>Mất mạng, chưa thay đổi được</Text>
        )}
        {empty}
        {rows}
        {modal}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.pageWide}>
      <View style={styles.innerWide}>
        <PageHeader
          title="Người dùng"
          sub={`${users.length} tài khoản`}
          right={addButton}
        />
        {!online && (
          <Text style={styles.error}>Mất mạng, chưa thay đổi được</Text>
        )}
        <View style={styles.card}>
          <View style={[styles.trWide, styles.thWide]}>
            <Text style={[styles.th, styles.colEmail]}>EMAIL</Text>
            <Text style={[styles.th, styles.colRole]}>VAI TRÒ</Text>
            <Text style={[styles.th, styles.colStatus]}>TRẠNG THÁI</Text>
            <View style={styles.colMenu} />
          </View>
          {empty && <View style={styles.trWide}>{empty}</View>}
          {rows}
        </View>
      </View>
      {modal}
    </ScrollView>
  );
}

function NewUserForm({
  disabled,
  onCreated,
  branchId,
  allowAdmin,
}: {
  disabled: boolean;
  onCreated: () => Promise<void>;
  branchId: string;
  allowAdmin: boolean; // chỉ Quản trị cấp cao tạo được Quản trị
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {}
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = validateNewUser(email, password);
    setErrors(found);
    setMessage(null);
    if (found.email || found.password) return;
    setBusy(true);
    const { error } = await createUser(
      email.trim().toLowerCase(),
      password,
      allowAdmin && isAdmin,
      branchId
    );
    setBusy(false);
    if (error) {
      setMessage({ ok: false, text: error });
      return;
    }
    setEmail("");
    setPassword("");
    setIsAdmin(false);
    setMessage({
      ok: true,
      text: "Đã tạo. Gửi email và mật khẩu ban đầu cho người đó.",
    });
    await onCreated();
  }

  const off = disabled || busy;
  return (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="Email"
        accessibilityLabel="Email Người dùng mới"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      {errors.email && <Text style={styles.error}>{errors.email}</Text>}
      <TextInput
        style={styles.input}
        placeholder="Mật khẩu ban đầu"
        accessibilityLabel="Mật khẩu ban đầu"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {errors.password && <Text style={styles.error}>{errors.password}</Text>}
      {allowAdmin && (
        <View style={styles.switchRow}>
          <Switch
            value={isAdmin}
            onValueChange={setIsAdmin}
            trackColor={switchTrack()}
            accessibilityLabel="Là Quản trị quán"
          />
          <Text>Là Quản trị quán</Text>
        </View>
      )}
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
      >
        <Text style={styles.buttonText}>{busy ? "Đang tạo…" : "Tạo"}</Text>
      </Pressable>
    </View>
  );
}

function ResetPasswordForm({
  userId,
  email,
  disabled,
  onClose,
}: {
  userId: string;
  email: string;
  disabled: boolean;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  async function submit() {
    const invalid = validatePassword(password);
    if (invalid) return setMessage({ ok: false, text: invalid });
    setBusy(true);
    setMessage(null);
    const { error } = await resetPassword(userId, password);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error });
    setPassword("");
    setMessage({
      ok: true,
      text: "Đã đặt lại. Gửi mật khẩu mới cho người đó.",
    });
  }

  const off = disabled || busy;
  return (
    <View style={styles.resetBox}>
      <TextInput
        style={styles.input}
        placeholder={`Mật khẩu mới cho ${email}`}
        secureTextEntry
        autoCapitalize="none"
        value={password}
        onChangeText={setPassword}
        accessibilityLabel={`Mật khẩu mới cho ${email}`}
      />
      {message && (
        <Text style={message.ok ? styles.ok : styles.error}>
          {message.text}
        </Text>
      )}
      <View style={styles.actions}>
        <Pressable
          style={[styles.button, styles.resetSave, off && styles.disabled]}
          disabled={off}
          onPress={submit}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{busy ? "Đang lưu…" : "Lưu"}</Text>
        </Pressable>
        <CloseButton onPress={onClose} />
      </View>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  container: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  addButton: {
    backgroundColor: c.accentDeep,
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonText: { color: c.onAccent, fontSize: 15, fontWeight: "600" },
  mobileCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  mobileTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  mobileInfo: { flex: 1, gap: 6 },
  email: { fontSize: 16, fontWeight: "600", color: c.ink },
  mutedInline: { color: c.muted, fontWeight: "400" },
  mutedText: { color: c.muted, fontSize: 14 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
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
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  form: { gap: 10 },
  resetBox: { gap: 8, marginTop: 8 },
  resetSave: { paddingHorizontal: 20, minHeight: 44 },
  pageWide: { padding: 24 },
  innerWide: { width: "100%", maxWidth: 1200, alignSelf: "center", gap: 16 },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    overflow: "hidden",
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
  colRole: { flex: 1.5, minWidth: 110 },
  colStatus: { flex: 1.2, minWidth: 90 },
  colMenu: { width: 52, alignItems: "flex-end" },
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
  title: { fontSize: 18, fontWeight: "700", color: c.ink },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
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
  error: { color: c.red },
  ok: { color: c.accentDeep },
  emptyText: { color: c.muted, fontSize: 15 },
}));
