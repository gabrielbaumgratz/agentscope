import { Config } from "@remotion/cli/config";

// The video reuses the README screenshots instead of keeping a second copy.
Config.setPublicDir("../docs/screenshots");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
