// Remotion CLI configuration — applies to `remotion studio` and `remotion render`.
// Docs: https://www.remotion.dev/docs/config
import { Config } from "@remotion/cli/config";

// TikTok-friendly output: H.264 video + AAC audio in an MP4, yuv420p pixels.
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setCrf(18); // lower = higher quality (18 is visually lossless)
Config.setAudioCodec("aac");
Config.setColorSpace("bt709"); // correct colors on phones

// JPEG frames are faster to capture; switch to "png" if you need transparency.
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);

Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer("angle");

// Use every available CPU core in the cloud runner.
Config.setConcurrency("100%");
