const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// three ≥ 0.185: bản CommonJS (`three.cjs`) gọi process.emitWarning, React Native không có → app chết ngay lúc nạp trên Android.
// Trỏ thẳng vào bản ESM mà three.cjs vốn chuyển tiếp tới (web đã dùng bản này).
const threeEsm = path.join(
  __dirname,
  "node_modules/three/build/three.module.js"
);
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === "three"
    ? { type: "sourceFile", filePath: threeEsm }
    : (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);

module.exports = config;
