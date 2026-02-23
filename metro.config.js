const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);

// Remove svg from source extensions (transformer)
// and add it back as a plain asset
config.resolver.sourceExts = config.resolver.sourceExts.filter(
  (ext) => ext !== "svg",
);
config.resolver.assetExts = [...config.resolver.assetExts, "svg"];

module.exports = config;
