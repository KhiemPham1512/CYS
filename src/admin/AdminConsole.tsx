import { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Pressable } from "../ui/Pressable";
import { CatalogScreen } from "../catalog/CatalogScreen";
import {
  adminPages,
  WIDE_LAYOUT,
  type AdminPageKey,
} from "../navigation/adminWeb";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Glyph, Logo, type GlyphKey } from "../ui/icons";
import { Menu, type MenuItem } from "../ui/Menu";
import { useOnline } from "../lib/useOnline";
import { Text } from "../ui/Text";
import { UsersScreen } from "../users/UsersScreen";
import type { Branch } from "../branches/api";
import { SystemScreen } from "../branches/SystemScreen";
import { AuditScreen } from "./AuditScreen";
import { OverviewScreen } from "./OverviewScreen";
import { UsageScreen } from "./UsageScreen";

type Page = AdminPageKey | "system";

// Web dành cho Quản trị: thanh bên trái + một trang một lúc. Dùng lại các màn quản trị đã có.
// branches != null: Quản trị cấp cao, đổi được quán đang xem và có trang Hệ thống.
export function AdminConsole({
  branchId: ownBranchId,
  branchName: ownBranchName,
  branches,
  onBranchesChanged,
  userId,
  email,
  onSignOut,
  onOpenApp,
}: {
  branchId: string;
  branchName: string;
  branches: Branch[] | null;
  onBranchesChanged: () => Promise<void>;
  userId: string;
  email: string;
  onSignOut: () => void;
  onOpenApp: () => void;
}) {
  const { theme, palette } = useTheme();
  const { width } = useWindowDimensions();
  const side = width >= WIDE_LAYOUT;
  const online = useOnline();
  const owner = branches !== null;
  const [page, setPage] = useState<Page>(owner ? "overview" : "audit");
  const [branchId, setBranchId] = useState(ownBranchId);
  const allBranches = page === "system" || page === "overview";
  // Quán đang xem vừa bị xóa ở trang Hệ thống: quay về quán của mình.
  useEffect(() => {
    if (branches && !branches.some((b) => b.branch_id === branchId))
      setBranchId(ownBranchId);
  }, [branches, branchId, ownBranchId]);
  const branchName =
    branches?.find((b) => b.branch_id === branchId)?.branch_name ??
    ownBranchName;
  const heading = allBranches ? "Toàn hệ thống" : branchName;

  const branchItems: MenuItem[] = (branches ?? []).map((b) => ({
    key: b.branch_id,
    label: b.branch_name,
    selected: !allBranches && b.branch_id === branchId,
    onPress: () => {
      setBranchId(b.branch_id);
      if (allBranches) setPage("audit");
    },
  }));

  const navItem = (
    key: string,
    label: string,
    icon: GlyphKey,
    selected: boolean,
    onPress: () => void,
    isTab = true
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole={isTab ? "tab" : "button"}
      aria-selected={isTab ? selected : undefined}
      style={(state) => {
        const { pressed, hovered } = state as {
          pressed: boolean;
          hovered?: boolean;
        };
        return [
          styles.item,
          !side && styles.itemTop,
          selected && styles.itemOn,
          !selected && hovered && styles.itemHover,
          pressed && styles.pressed,
        ];
      }}
    >
      <Glyph
        name={icon}
        color={selected ? palette.accentDeep : palette.muted}
        size={20}
      />
      <Text
        style={[styles.itemText, selected && styles.itemTextOn]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
  const pageNav = adminPages(owner).map((p) =>
    navItem(p.key, p.label, p.icon, page === p.key, () => setPage(p.key))
  );
  const systemNav = owner
    ? navItem("system", "Hệ thống", "settings", page === "system", () =>
        setPage("system")
      )
    : null;
  // Quay về app tồn kho (iPhone qua Safari không có app riêng).
  const appNav = navItem(
    "open-app",
    "Mở app tồn kho",
    "external",
    false,
    onOpenApp,
    false
  );

  return (
    <View style={[styles.root, side && styles.rootSide]}>
      {side ? (
        <View style={styles.sidebar}>
          <View style={styles.brand}>
            <Logo theme={theme} size={32} />
            <Text style={styles.brandTitle} numberOfLines={1}>
              {owner ? "Quản trị cấp cao" : "Quản trị"}
            </Text>
          </View>
          {owner ? (
            <Menu
              items={branchItems}
              label="Chọn Chi nhánh"
              width={232}
              triggerStyle={styles.branchPicker}
              trigger={
                <>
                  <Glyph name="building" color={palette.muted} size={16} />
                  <Text style={styles.branchPickerText} numberOfLines={1}>
                    {heading}
                  </Text>
                  <Glyph name="chevDown" color={palette.muted} size={16} />
                </>
              }
            />
          ) : (
            <View style={styles.branchStatic}>
              <Glyph name="building" color={palette.muted} size={16} />
              <Text style={styles.branchStaticText} numberOfLines={1}>
                {branchName}
              </Text>
            </View>
          )}
          <ScrollView
            style={styles.grow}
            contentContainerStyle={styles.navList}
          >
            <View style={styles.navList} accessibilityRole="tablist">
              {pageNav}
              <View style={styles.divider} />
              {systemNav}
            </View>
            {appNav}
          </ScrollView>
          <Account email={email} onSignOut={onSignOut} />
        </View>
      ) : (
        <View style={styles.topbar}>
          <View style={styles.brand}>
            <Logo theme={theme} size={28} />
            {owner ? (
              <View style={styles.narrowBranchWrap}>
                <Menu
                  items={branchItems}
                  label="Chọn Chi nhánh"
                  width={232}
                  triggerStyle={styles.branchPickerCompact}
                  trigger={
                    <>
                      <Glyph name="building" color={palette.muted} size={16} />
                      <Text style={styles.branchPickerText} numberOfLines={1}>
                        {heading}
                      </Text>
                      <Glyph name="chevDown" color={palette.muted} size={16} />
                    </>
                  }
                />
              </View>
            ) : (
              <Text style={styles.narrowBranchText} numberOfLines={1}>
                {branchName}
              </Text>
            )}
            <Account email={email} onSignOut={onSignOut} compact />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.navRow} accessibilityRole="tablist">
              {pageNav}
              {systemNav}
              {appNav}
            </View>
          </ScrollView>
        </View>
      )}

      {/* key=branchId: đổi quán thì các trang tải lại từ đầu, không lẫn dữ liệu quán cũ. */}
      <View style={styles.content} key={allBranches ? page : branchId}>
        {!online && (
          <Text style={styles.offline}>Mất mạng, đang chờ kết nối lại</Text>
        )}
        {page === "overview" && branches && (
          <OverviewScreen branches={branches} />
        )}
        {page === "audit" && <AuditScreen branchId={branchId} />}
        {page === "usage" && (
          <UsageScreen branchId={branchId} branches={branches} />
        )}
        {page === "users" && (
          <UsersScreen
            branchId={branchId}
            currentUserId={userId}
            role={owner ? "owner" : "branch_admin"}
          />
        )}
        {page === "catalog" && (
          <CatalogScreen branchId={branchId} isAdmin bulkEdit />
        )}
        {page === "system" && branches && (
          <SystemScreen
            branches={branches}
            currentUserId={userId}
            onBranchesChanged={onBranchesChanged}
          />
        )}
      </View>
    </View>
  );
}

function Account({
  email,
  onSignOut,
  compact,
}: {
  email: string;
  onSignOut: () => void;
  compact?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={compact ? styles.accountCompact : styles.account}>
      {!compact && (
        <Text style={styles.email} numberOfLines={1}>
          {email}
        </Text>
      )}
      <Pressable
        onPress={onSignOut}
        accessibilityRole="button"
        accessibilityLabel="Đăng xuất"
        style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
      >
        <Glyph name="logout" color={palette.red} size={18} />
        {!compact && <Text style={styles.logoutText}>Đăng xuất</Text>}
      </Pressable>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  root: { flex: 1, width: "100%", alignSelf: "stretch", backgroundColor: c.bg },
  rootSide: { flexDirection: "row" },
  grow: { flex: 1 },
  pressed: { opacity: 0.7 },
  sidebar: {
    width: 248,
    padding: 16,
    gap: 12,
    backgroundColor: c.surface,
    borderRightWidth: 1,
    borderRightColor: c.line,
  },
  topbar: {
    padding: 12,
    gap: 8,
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: c.ink },
  branchPicker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  branchPickerCompact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  branchPickerText: { flex: 1, fontSize: 14, fontWeight: "600", color: c.ink },
  branchStatic: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  branchStaticText: { flex: 1, fontSize: 14, color: c.muted },
  narrowBranchWrap: { flex: 1, minWidth: 0 },
  narrowBranchText: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    fontWeight: "700",
    color: c.ink,
  },
  navList: { gap: 4 },
  divider: { height: 1, backgroundColor: c.line, marginVertical: 8 },
  navRow: { flexDirection: "row", gap: 6 },
  item: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  itemTop: { borderWidth: 1, borderColor: c.line, gap: 8 },
  itemOn: { backgroundColor: c.accentSoft, borderColor: c.accentDeep },
  itemHover: { backgroundColor: c.accentSoft },
  itemText: { fontSize: 15, fontWeight: "500", color: c.ink },
  itemTextOn: { fontWeight: "700", color: c.accentDeep },
  account: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
    paddingTop: 12,
  },
  accountCompact: { flexDirection: "row" },
  email: { fontSize: 13, color: c.muted },
  logout: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: { fontSize: 15, fontWeight: "600", color: c.red },
  content: { flex: 1 },
  offline: {
    backgroundColor: c.redSoft,
    color: c.red,
    textAlign: "center",
    padding: 8,
    fontWeight: "600",
  },
}));
