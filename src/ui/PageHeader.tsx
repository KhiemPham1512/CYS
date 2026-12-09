import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "./Text";

// Tiêu đề trang của web admin: tên trang + dòng phụ và vùng thao tác bên phải.
export function PageHeader({
  title,
  sub,
  right,
  style,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.head, style]}>
      <View style={styles.left}>
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  head: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  left: {
    flex: 1,
    minWidth: 200,
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 12,
  },
  right: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 24, fontWeight: "700", color: c.ink },
  sub: { fontSize: 14, color: c.muted },
}));
