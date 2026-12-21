import { Asset } from "expo-asset";
import { cacheDirectory, copyAsync } from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { Platform } from "react-native";

// expo-gl trên điện thoại giải mã ảnh bằng stb_image (không đọc được WebP) → đổi sang PNG một lần; web đọc thẳng.
export async function textureUrl(src: number): Promise<string> {
  if (Platform.OS === "web") return src as unknown as string;
  const asset = await Asset.fromModule(src).downloadAsync();
  let uri = asset.localUri ?? asset.uri;
  // APK release: ảnh là tài nguyên Android (tên trần, không có "file://") → chép ra cache như r3f làm
  if (!uri.includes(":")) {
    const to = `${cacheDirectory}ExponentAsset-${asset.hash}.${asset.type}`;
    await copyAsync({ from: uri, to });
    uri = to;
  }
  const png = await ImageManipulator.manipulateAsync(uri, [], {
    format: ImageManipulator.SaveFormat.PNG,
  });
  return png.uri;
}
