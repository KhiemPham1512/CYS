import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from "@expo-google-fonts/be-vietnam-pro";
import {
  Baloo2_600SemiBold,
  Baloo2_800ExtraBold,
} from "@expo-google-fonts/baloo-2";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import {
  type ComponentRef,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Pressable } from "./src/ui/Pressable";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Loading } from "./src/ui/Loading";
import { GuideSheet } from "./src/guide/GuideSheet";
import type { Session } from "@supabase/supabase-js";
import { BlurTargetView } from "expo-blur";
import { supabase } from "./src/lib/supabase";
import { signOutAndClear } from "./src/lib/localData";
import { useOnline } from "./src/lib/useOnline";
import { useLockWatch } from "./src/lib/useLockWatch";
import { useResumeReset } from "./src/lib/useResumeReset";
import type { HubKey, MainTabKey } from "./src/navigation/tabs";
import {
  navBack,
  navCloseHub,
  navGo,
  navReplace,
  navStart,
  navToggleHub,
} from "./src/navigation/history";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import type { Palette } from "./src/theme/themes";
import { Bow, Glyph, Logo } from "./src/ui/icons";
import { HubSheet } from "./src/ui/HubSheet";
import { ConfirmHost } from "./src/ui/ConfirmHost";
import { MenuScreen } from "./src/ui/MenuScreen";
import { fontFamily, useReduceMotion } from "./src/ui/motion";
import { Splash, SPLASH_BG } from "./src/ui/Splash";
import { UpdateBanner } from "./src/update/UpdateBanner";
import { onPushOpen, registerPush, watchPushToken } from "./src/push/push";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TabBar } from "./src/ui/TabBar";
import { AdminWebGate } from "./src/admin/AdminWebGate";
import { DevScreen } from "./src/admin/DevScreen";
import { BranchChooser, ModeChooser } from "./src/admin/ModeChooser";
import {
  isOwner,
  listBranches,
  loadMyBranch,
  type Branch,
} from "./src/branches/api";
import {
  readSavedHome,
  saveHome,
  type SavedHome,
} from "./src/branches/savedHome";
import { primeProfile } from "./src/profile/api";
import { adminWebView, type WebMode } from "./src/navigation/adminWeb";
import { CatalogScreen } from "./src/catalog/CatalogScreen";
import { CountScreen } from "./src/stock/CountScreen";
import { StockScreen } from "./src/stock/StockScreen";
import { ExpiryScreen } from "./src/stock/ExpiryScreen";
import { ExportScreen } from "./src/orders/ExportScreen";
import { OrderScreen } from "./src/orders/OrderScreen";
import { OwedScreen } from "./src/orders/OwedScreen";
import { ReceiveScreen } from "./src/orders/ReceiveScreen";
import { UseScreen } from "./src/stock/UseScreen";
import { ReadOrderScreen } from "./src/supplier/ReadOrderScreen";
import { QuizPopup } from "./src/game/QuizPopup";
import { BrewScreen } from "./src/brew/BrewScreen";
import { RecipeBookScreen } from "./src/recipes/RecipeBookScreen";
import { BrewDevPreview } from "./src/brew/dev/BrewDevPreview";

const LOCKED_MESSAGE = "Người dùng này đã bị khóa. Liên hệ Quản trị.";
const GUIDE_SEEN_KEY = "cys.guide-seen";
// RLS không phân biệt bị khóa, bị gỡ hay đã Chuyển quán.
const NO_ACCESS_MESSAGE =
  "Bạn không còn ở Chi nhánh này (bị khóa, bị gỡ hoặc đã chuyển quán). Đăng nhập lại hoặc liên hệ Quản trị.";

// Chỉ khi phát triển trên web: ?brewdev=art|chars|zones|play|book|audio|shell xem thử phần game, không cần đăng nhập.
const BREW_DEV =
  __DEV__ && Platform.OS === "web" && typeof location !== "undefined"
    ? new URLSearchParams(location.search).get("brewdev")
    : null;

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {BREW_DEV ? <BrewDevPreview view={BREW_DEV} /> : <Root />}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { palette, ready: themeReady } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
    Baloo2_600SemiBold, // font game (DESIGN.md: tên game, nút to, điểm)
    Baloo2_800ExtraBold,
  });
  const [session, setSession] = useState<Session | null | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const online = useOnline();
  const resets = useResumeReset();
  const onLocked = useCallback(() => {
    setNotice(NO_ACCESS_MESSAGE);
    void signOutAndClear("local"); // đã bị cấm: chỉ xóa phiên trên máy
  }, []);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) setNotice(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Đăng ký nhận thông báo đẩy cho người đang đăng nhập (đổi người trên cùng máy thì token chuyển sang người mới).
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    void registerPush();
    return watchPushToken();
  }, [userId]);

  const styles = useMemo(() => makeStyles(palette), [palette]);
  // Font lỗi thì dùng font hệ thống, không treo màn trắng.
  if (!themeReady || (!fontsLoaded && !fontError))
    return <View style={{ flex: 1, backgroundColor: SPLASH_BG }} />; // nối liền màn chờ hệ thống
  return (
    <View style={styles.root}>
      {!online && (
        <Text style={styles.offline} accessibilityRole="alert">
          Mất mạng — không lưu được thay đổi cho tới khi có mạng lại.
        </Text>
      )}
      <UpdateBanner underBar={!online} />
      <View style={styles.body}>
        {session === undefined ? (
          <Loading />
        ) : session ? (
          <HomeScreen
            // đổi người: dựng lại, không sót quán/lựa chọn của người trước; chạy ngầm lâu: dựng lại cho mới
            key={`${session.user.id}-${resets}`}
            userId={session.user.id}
            email={session.user.email ?? ""}
            online={online}
            onLocked={onLocked}
          />
        ) : (
          <LoginScreen online={online} notice={notice} />
        )}
      </View>
      <ConfirmHost />
      {!splashDone && <Splash onDone={finishSplash} />}
      <StatusBar style="dark" />
    </View>
  );
}

function LoginScreen({
  online,
  notice,
}: {
  online: boolean;
  notice: string | null;
}) {
  const { theme, palette } = useTheme();
  const styles = useMemo(() => makeStyles(palette), [palette]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focus, setFocus] = useState<"email" | "password" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(notice);

  async function signIn() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(
        error.code === "user_banned"
          ? LOCKED_MESSAGE
          : "Sai email hoặc mật khẩu, hoặc lỗi kết nối."
      );
    }
    setBusy(false);
  }

  const disabled = !online || busy || !email || !password;
  const field = (name: "email" | "password") => [
    styles.field,
    { borderColor: focus === name ? palette.accent : palette.line },
    focus === name && { borderWidth: 2 },
  ];
  return (
    <Enter k="login" style={styles.form}>
      <View style={styles.logoWrap}>
        <Logo theme={theme} size={80} />
        {theme === "pink" && (
          <View style={styles.logoBow}>
            <Bow color={palette.accent} width={30} />
          </View>
        )}
      </View>
      <Text style={styles.loginTitle}>Chào mừng trở lại</Text>
      <Text style={styles.loginSub}>Đăng nhập để quản lý kho của quán</Text>

      <Text style={styles.label}>Email</Text>
      <View style={field("email")}>
        <Glyph
          name="mail"
          color={focus === "email" ? palette.accent : palette.muted}
          size={20}
        />
        <TextInput
          style={styles.fieldInput}
          placeholder="nhanvien@quan.vn"
          accessibilityLabel="Email"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          onFocus={() => setFocus("email")}
          onBlur={() => setFocus(null)}
        />
      </View>

      <Text style={styles.label}>Mật khẩu</Text>
      <View style={field("password")}>
        <Glyph
          name="lock"
          color={focus === "password" ? palette.accent : palette.muted}
          size={20}
        />
        <TextInput
          style={styles.fieldInput}
          placeholder="••••••••"
          accessibilityLabel="Mật khẩu"
          placeholderTextColor={palette.muted}
          secureTextEntry={!showPassword}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onFocus={() => setFocus("password")}
          onBlur={() => setFocus(null)}
          onSubmitEditing={() => !disabled && signIn()}
        />
        <Pressable
          onPress={() => setShowPassword((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          hitSlop={10}
        >
          <Glyph
            name="eye"
            color={showPassword ? palette.accent : palette.muted}
            size={20}
          />
        </Pressable>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable
        style={({ pressed }) => [
          styles.button,
          disabled && styles.buttonDisabled,
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
        disabled={disabled}
        onPress={signIn}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Text>
      </Pressable>
      <Text style={styles.fine}>
        Tài khoản do Quản trị cấp. Quên mật khẩu? Liên hệ Quản trị.
      </Text>
    </Enter>
  );
}

// Trang/màn mới vào: mờ dần và trượt lên nhẹ (220 ms). Giảm chuyển động thì chỉ mờ.
function Enter({
  k,
  children,
  style,
}: {
  k: string;
  children: ReactNode;
  style?: object;
}) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    Animated.timing(v, {
      toValue: 1,
      duration: reduce ? 120 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [k, reduce, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            {
              translateY: reduce
                ? 0
                : v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

type HomeView = "stock" | "use" | "catalog" | "menu" | HubKey | "dev";

// shortcut: Chế độ phát triển tạm ẩn (user chốt 08/12), code DevScreen giữ nguyên; bật lại khi làm lại tính năng.
const DEV_MODE_ENABLED = false;

// Màn tự cập nhật theo thời gian thực: giữ lại khi chuyển tab. Màn khác dựng mới mỗi lần mở.
const KEEP_ALIVE = new Set<HomeView>([
  "stock",
  "use",
  "catalog",
  "order",
  "receive",
  "owed",
  "expiry",
]);

// Màn đang ẩn không dựng lại khi đổi tab (JS rảnh đúng lúc chuyển cảnh); hiện lại thì dựng với props mới nhất.
// Dữ liệu thời gian thực của màn ẩn vẫn cập nhật vì nằm trong state của chính màn đó.
const Frozen = memo(
  ({ children }: { active: boolean; children: ReactNode }) => <>{children}</>,
  (_prev, next) => !next.active
);

// Một màn trong khung chính: ẩn khi không chọn (vẫn giữ dữ liệu); hiện lại thì mờ dần + trượt nhẹ.
// Các màn xếp chồng, màn ẩn chỉ trong suốt và không nhận chạm: Android không vẽ view trong suốt, còn
// display: none → flex bắt dựng lại bố cục cả màn (~150 ms một khung trên e6899219 mỗi lần đổi tab).
// Web vẫn display: none để ô ẩn không nhận Tab bàn phím.
function Pane({ active, children }: { active: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(active ? 0 : 1)).current;
  useEffect(() => {
    // Ẩn thì về 0 ngay: lần hiện lại khung đầu đã trong suốt, không lóe đủ màn rồi mới mờ dần.
    if (!active) {
      v.setValue(0);
      return;
    }
    Animated.timing(v, {
      toValue: 1,
      duration: reduce ? 100 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [active, reduce, v]);
  return (
    <Animated.View
      pointerEvents={active ? "auto" : "none"}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!active}
      style={[
        StyleSheet.absoluteFill,
        Platform.OS === "web" && !active && { display: "none" },
        {
          opacity: v,
          transform: [
            {
              translateY: reduce
                ? 0
                : v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }),
            },
          ],
        },
      ]}
    >
      <Frozen active={active}>{children}</Frozen>
    </Animated.View>
  );
}

const TITLES: Record<HomeView, string> = {
  stock: "Tồn kho",
  use: "Ghi dùng",
  catalog: "Danh mục",
  menu: "Tài khoản",
  order: "Đặt hàng",
  receive: "Nhận hàng",
  owed: "Hàng thiếu",
  readOrder: "Đọc ảnh đơn",
  count: "Kiểm kho",
  expiry: "Hạn dùng",
  export: "Xuất ảnh",
  recipes: "Công thức",
  game: "Mini game",
  dev: "Chế độ phát triển",
};

function HomeScreen({
  userId,
  email,
  online,
  onLocked,
}: {
  userId: string;
  email: string;
  online: boolean;
  onLocked: () => void;
}) {
  const { theme, palette } = useTheme();
  const styles = useMemo(() => makeStyles(palette), [palette]);
  // undefined = đang tải; null = không có Chi nhánh (chưa là thành viên hoặc bị khóa).
  const [ownBranch, setOwnBranch] = useState<Branch | null | undefined>();
  useLockWatch(userId, ownBranch?.branch_id, onLocked);
  // Quản trị cấp cao trên web: danh sách mọi quán (null = không phải cấp cao) và quán đang mở trong app tồn kho.
  const [ownerBranches, setOwnerBranches] = useState<Branch[] | null>(null);
  const [appBranch, setAppBranch] = useState<Branch | null>(null);
  const branch = appBranch ?? ownBranch;
  const [error, setError] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [webChoice, setWebChoice] = useState<WebMode | null>(null); // chỉ Quản trị trên web dùng
  const [nav, setNav] = useState(() => navStart<HomeView>("stock"));
  const { view, hub: hubOpen } = nav.cur;
  const go = (v: HomeView) => setNav((s) => navGo(s, { view: v, hub: false }));
  const replaceView = (v: HomeView) => setNav((s) => navReplace(s, v));
  const closeHub = () => setNav(navCloseHub);
  const blurTarget = useRef<ComponentRef<typeof View>>(null); // phần Hub làm mờ phía sau
  // Đăng ký một lần khi mở Home: lớp trong màn (sửa hồ sơ...) đăng ký sau nên được hỏi trước.
  const navRef = useRef(nav);
  navRef.current = nav;
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const prev = navBack(navRef.current);
      if (!prev) return false; // hết lịch sử: thoát app như cũ
      setNav(prev);
      return true;
    });
    return () => sub.remove();
  }, []);
  const [devMode, setDevMode] = useState(false);
  const [gamePlaying, setGamePlaying] = useState(false);
  // Đang trong ca game: ẩn tiêu đề + thanh tab (tránh bấm nhầm sang Tồn kho giữa ca, rộng chỗ cho quầy).
  const hideChrome = gamePlaying && view === "game";
  // Bấm thông báo Hạn dùng (cả khi app đang tắt) thì mở thẳng màn Hạn dùng.
  useEffect(
    () =>
      onPushOpen(() =>
        setNav((s) => navGo(navCloseHub(s), { view: "expiry", hub: false }))
      ),
    []
  );
  // Hướng dẫn: lần đầu vào app trên máy này tự mở mục lục; sau đó mở bằng nút ? ở Tồn kho.
  const [guideOpen, setGuideOpen] = useState(false);
  const hasBranch = !!branch;
  useEffect(() => {
    if (!hasBranch) return;
    AsyncStorage.getItem(GUIDE_SEEN_KEY)
      .then((seen) => {
        if (seen) return;
        setGuideOpen(true);
        // Đánh dấu ngay khi mở: chỉ tự hiện một lần, bỏ dở thì xem lại bằng nút ?.
        return AsyncStorage.setItem(GUIDE_SEEN_KEY, "1");
      })
      .catch(() => {}); // không đọc được bộ nhớ máy: bỏ qua, vẫn mở bằng nút ?
  }, [hasBranch]);
  const devTapRef = useRef<{ count: number; firstAt: number }>({
    count: 0,
    firstAt: 0,
  });

  const onLogoPress = () => {
    if (!DEV_MODE_ENABLED || !isAdmin || view !== "stock") return;
    const now = Date.now();
    if (
      devTapRef.current.count === 0 ||
      now - devTapRef.current.firstAt > 6000
    ) {
      devTapRef.current = { count: 1, firstAt: now };
      return;
    }
    const next = devTapRef.current.count + 1;
    if (next >= 10) {
      devTapRef.current = { count: 0, firstAt: 0 };
      setDevMode(true);
      go("dev");
    } else {
      devTapRef.current.count = next;
    }
  };

  useEffect(() => {
    let fresh = false; // bản lưu đọc xong sau kết quả mạng thì bỏ
    const show = (h: SavedHome) => {
      setIsAdmin(h.isAdmin);
      setOwnerBranches(h.ownerBranches);
      setOwnBranch(h.branch);
    };
    void readSavedHome(userId).then((h) => h && !fresh && show(h));
    void primeProfile(userId);
    void (async () => {
      const web = Platform.OS === "web";
      const [me, owner] = await Promise.all([
        loadMyBranch(userId),
        web ? isOwner() : null, // người không phải cấp cao nhận false
      ]);
      if (me.error) {
        setError(true);
        setOwnBranch((b) => b ?? null); // mất mạng: giữ bản lưu nếu đã hiện
        return;
      }
      // Hỏi danh sách quán TRƯỚC khi hết màn chờ: không thì bấm "App tồn kho" sớm sẽ vào app rồi
      // màn chọn Chi nhánh bật lên giữa chừng. Lỗi khi hỏi thì mở Chi nhánh của chính mình như trước
      // (bản lưu cũng mất danh sách quán tới lần tải được sau).
      const ownerBranches =
        me.data?.isAdmin && owner?.owner ? (await listBranches()).data : null;
      const home = me.data && { ...me.data, ownerBranches };
      fresh = true;
      setError(false);
      saveHome(userId, home);
      if (home) show(home);
      else {
        setIsAdmin(false);
        setOwnerBranches(null);
        setOwnBranch(null);
      }
    })();
  }, [userId]);

  const selectedTab: MainTabKey =
    view === "stock" || view === "use" || view === "catalog" || view === "menu"
      ? view
      : "hub";
  const onTab = (key: MainTabKey) => {
    if (key === "hub") setNav(navToggleHub);
    else setNav((s) => navGo(navCloseHub(s), { view: key, hub: false }));
  };
  // Không đóng Hub trước: lùi từ màn vừa chọn thì Hub mở lại như lúc chọn.
  const onHubPick = (key: HubKey) => go(key);

  const [mounted, setMounted] = useState<HomeView[]>(["stock"]);
  useEffect(() => {
    if (KEEP_ALIVE.has(view))
      setMounted((m) => (m.includes(view) ? m : [...m, view]));
  }, [view]);

  function renderView(k: HomeView) {
    if (!branch) return null;
    const id = branch.branch_id;
    switch (k) {
      case "stock":
        return <StockScreen branchId={id} />;
      case "use":
        return <UseScreen branchId={id} userId={userId} isAdmin={isAdmin} />;
      case "order":
        return <OrderScreen branchId={id} branchName={branch.branch_name} />;
      case "receive":
        return <ReceiveScreen branchId={id} isAdmin={isAdmin} />;
      case "owed":
        return <OwedScreen branchId={id} />;
      case "expiry":
        return <ExpiryScreen branchId={id} />;
      case "export":
        return <ExportScreen branchId={id} branchName={branch.branch_name} />;
      case "count":
        return <CountScreen branchId={id} />;
      case "menu":
        return (
          <MenuScreen
            userId={userId}
            email={email}
            isAdmin={isAdmin}
            branchName={branch.branch_name}
            online={online}
            onSignOut={() => void signOutAndClear()}
            onOpenAdmin={
              webChoice === "app"
                ? () => {
                    setAppBranch(null); // mở lại App tồn kho thì chọn quán lại
                    setWebChoice("console");
                  }
                : undefined
            }
          />
        );
      case "readOrder":
        return <ReadOrderScreen userId={userId} branchId={id} />;
      case "catalog":
        // App tồn kho chỉ xem Danh mục; sửa món ở Trang Quản trị (AdminConsole).
        return <CatalogScreen branchId={id} isAdmin={false} />;
      case "recipes":
        return <RecipeBookScreen />;
      case "game":
        return (
          <BrewScreen
            branchId={id}
            isAdmin={isAdmin}
            onOpenRecipes={() => go("recipes")}
            onPlaying={setGamePlaying}
          />
        );
      case "dev":
        return (
          <DevScreen
            branchId={id}
            branchName={branch.branch_name}
            onExit={() => {
              setDevMode(false);
              replaceView("stock");
            }}
          />
        );
    }
  }

  // Web: Quản trị chọn bảng điều khiển hoặc app tồn kho; nhân viên và điện thoại dùng app.
  const webView = adminWebView(Platform.OS === "web", isAdmin, webChoice);
  if (branch && webView === "choose")
    return (
      <ModeChooser
        branchName={branch.branch_name}
        onPick={setWebChoice}
        onSignOut={() => void signOutAndClear()}
      />
    );
  if (branch && webView === "console")
    return (
      <AdminWebGate
        branch={branch}
        userId={userId}
        email={email}
        onOpenApp={() => setWebChoice("app")}
      />
    );
  if (branch && webView === "app" && ownerBranches && !appBranch)
    return (
      <BranchChooser
        branches={ownerBranches}
        onPick={(b) => {
          setNav(navStart<HomeView>("stock"));
          setMounted(["stock"]); // màn giữ lại của quán trước không dựng lại cho quán mới
          setAppBranch(b);
        }}
        onBack={() => setWebChoice(null)}
        onSignOut={() => void signOutAndClear()}
      />
    );

  if (branch) {
    return (
      <View style={[styles.homeContainer, hideChrome && { paddingTop: 0 }]}>
        <BlurTargetView ref={blurTarget} style={styles.content}>
          {/* Hub mở: nội dung sau thành một ảnh cố định, khỏi vẽ lại hàng trăm lệnh mỗi khung. */}
          <View
            style={styles.content}
            collapsable={false}
            renderToHardwareTextureAndroid={hubOpen}
          >
            {!hideChrome && (
              <View style={styles.topBar}>
                <View style={styles.topTitle}>
                  <Text style={styles.screenTitle} numberOfLines={1}>
                    {TITLES[view]}
                    {theme === "pink" && view === "stock" ? "  " : ""}
                  </Text>
                  <Text style={styles.branchSub} numberOfLines={1}>
                    {branch.branch_name}
                  </Text>
                </View>
                {theme === "pink" && view === "stock" && (
                  <Bow color={palette.accent} width={26} />
                )}
                {view === "stock" && (
                  <Pressable
                    onPress={() => setGuideOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Hướng dẫn"
                    hitSlop={6}
                    style={styles.helpButton}
                  >
                    <Glyph name="help" color={palette.accentDeep} size={26} />
                  </Pressable>
                )}
                <Pressable
                  onPress={onLogoPress}
                  accessibilityRole="button"
                  accessibilityLabel="Logo"
                >
                  <Logo theme={theme} size={34} />
                </Pressable>
              </View>
            )}
            {devMode && !hideChrome && (
              <Pressable
                style={styles.devStrip}
                onPress={() => go("dev")}
                accessibilityRole="button"
              >
                <Text style={styles.devStripText}>Chế độ phát triển</Text>
              </Pressable>
            )}
            {/* Màn đã mở được giữ lại (ẩn đi) để quay lại tức thì, không tải lại; chỉ màn có cập nhật thời gian thực. */}
            <View style={styles.content}>
              {mounted.map((k) => (
                <Pane
                  key={`${theme}-${branch.branch_id}-${k}`}
                  active={k === view}
                >
                  {renderView(k)}
                </Pane>
              ))}
              {!KEEP_ALIVE.has(view) && (
                <Pane key={`fresh-${theme}-${branch.branch_id}-${view}`} active>
                  {renderView(view)}
                </Pane>
              )}
            </View>
          </View>
        </BlurTargetView>
        {/* shortcut: số đỏ trên Hub chưa nối dữ liệu (đơn chờ nhận, hạn sắp tới); làm ở PR từng màn. */}
        <HubSheet
          open={hubOpen}
          badges={{}}
          onPick={onHubPick}
          onClose={closeHub}
          blurTarget={blurTarget}
        />
        {!hideChrome && (
          <TabBar selected={selectedTab} hubOpen={hubOpen} onSelect={onTab} />
        )}
        {guideOpen && <GuideSheet onClose={() => setGuideOpen(false)} />}
        <QuizPopup branchId={branch.branch_id} userId={userId} />
      </View>
    );
  }

  return (
    <View style={styles.form}>
      {branch === undefined ? (
        <Loading />
      ) : error ? (
        <Text style={styles.error}>Không tải được dữ liệu. Kiểm tra mạng.</Text>
      ) : (
        <Text style={styles.error}>
          Bạn chưa thuộc Chi nhánh nào hoặc đã bị khóa. Liên hệ Quản trị.
        </Text>
      )}
      <Pressable
        style={styles.linkButton}
        onPress={() => void signOutAndClear()}
        accessibilityRole="button"
      >
        <Text style={styles.link}>Đăng xuất</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    offline: {
      backgroundColor: c.red,
      color: "#fff",
      padding: 12,
      paddingTop: 48,
      textAlign: "center",
      fontFamily: fontFamily.semi,
    },
    body: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    form: { width: "100%", maxWidth: 392, gap: 8, padding: 16 },
    logoWrap: { alignSelf: "center", marginBottom: 12 },
    logoBow: {
      position: "absolute",
      top: -6,
      right: -18,
      transform: [{ rotate: "14deg" }],
    },
    loginTitle: { fontSize: 26, fontFamily: fontFamily.bold, color: c.ink },
    loginSub: {
      fontSize: 14,
      color: c.muted,
      fontFamily: fontFamily.regular,
      marginBottom: 10,
    },
    label: {
      fontSize: 12,
      color: c.muted,
      fontFamily: fontFamily.medium,
      marginTop: 4,
    },
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      minHeight: 52,
    },
    fieldInput: {
      flex: 1,
      fontSize: 15,
      color: c.ink,
      fontFamily: fontFamily.regular,
      paddingVertical: 12,
    },
    error: { color: c.red, textAlign: "center", fontFamily: fontFamily.medium },
    button: {
      backgroundColor: c.accentDeep,
      borderRadius: 16,
      padding: 14,
      alignItems: "center",
      minHeight: 52,
      justifyContent: "center",
      marginTop: 10,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: {
      color: c.onAccent,
      fontSize: 16,
      fontFamily: fontFamily.semi,
    },
    fine: {
      color: c.muted,
      fontSize: 12,
      textAlign: "center",
      fontFamily: fontFamily.regular,
      marginTop: 8,
    },
    linkButton: { padding: 12, alignItems: "center", minHeight: 44 },
    link: { color: c.accentDeep, fontSize: 16, fontFamily: fontFamily.medium },
    homeContainer: { flex: 1, width: "100%", paddingTop: 36 },
    content: { flex: 1 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    topTitle: { flex: 1 },
    helpButton: {
      width: 40,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    screenTitle: { fontSize: 24, fontFamily: fontFamily.bold, color: c.ink },
    branchSub: { fontSize: 12, color: c.muted, fontFamily: fontFamily.regular },
    devStrip: {
      backgroundColor: c.amberSoft,
      paddingVertical: 6,
      paddingHorizontal: 16,
      alignItems: "center",
    },
    devStripText: {
      color: c.amber,
      fontSize: 12,
      fontFamily: fontFamily.semi,
    },
  });
