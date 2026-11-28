import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

export const ProgressBar: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          height: 14,
          width: `${progress * 100}%`,
          background: color,
          boxShadow: `0 0 20px ${color}`,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Approximate TikTok UI overlay regions (1080x1920).
 * Top: status/tabs. Bottom: caption, sound. Right: like/comment/share rail.
 */
export const SafeZones: React.FC = () => {
  const zone: React.CSSProperties = {
    position: "absolute",
    background: "rgba(255,0,0,0.25)",
    border: "3px dashed rgba(255,0,0,0.8)",
  };
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ ...zone, top: 0, left: 0, right: 0, height: 160 }} />
      <div style={{ ...zone, bottom: 0, left: 0, right: 0, height: 380 }} />
      <div style={{ ...zone, top: 600, right: 0, width: 140, bottom: 380 }} />
    </AbsoluteFill>
  );
};
