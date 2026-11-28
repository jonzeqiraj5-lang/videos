import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedWords } from "./AnimatedWords";
import { fontFamily } from "./fonts";
import type { Scene } from "./schema";

type Props = { scene: Scene; textColor: string; accentColor: string };

export const SceneCard: React.FC<Props> = ({ scene, textColor, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 140 } });
  const emojiPop = spring({ frame: frame - 2, fps, config: { damping: 7, stiffness: 160 } });
  const emojiFloat = Math.sin(frame / 10) * 10;
  const headlineWords = scene.headline.split(/\s+/).filter(Boolean).length;
  const bodyDelay = 8 + headlineWords * 3;
  const body = spring({ frame: frame - bodyDelay, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        // keep content clear of TikTok's bottom caption + right button rail
        padding: "0 150px 240px 90px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 40,
          transform: `translateY(${interpolate(enter, [0, 1], [120, 0])}px)`,
          opacity: enter,
        }}
      >
        {scene.emoji ? (
          <div
            style={{
              fontSize: 200,
              lineHeight: 1,
              transform: `scale(${emojiPop}) translateY(${emojiFloat}px) rotate(${interpolate(
                emojiPop,
                [0, 1],
                [-30, 0],
              )}deg)`,
            }}
          >
            {scene.emoji}
          </div>
        ) : null}
        {scene.kicker ? (
          <div
            style={{
              fontFamily,
              fontWeight: 800,
              fontSize: 48,
              textTransform: "uppercase",
              letterSpacing: 6,
              color: "#111",
              background: accentColor,
              padding: "14px 34px",
              borderRadius: 999,
              transform: `scale(${enter})`,
            }}
          >
            {scene.kicker}
          </div>
        ) : null}
        <AnimatedWords
          text={scene.headline}
          fontSize={96}
          color={textColor}
          highlightColor={accentColor}
          delay={6}
          stagger={3}
          fontFamily={fontFamily}
        />
        {scene.body ? (
          <div
            style={{
              fontFamily,
              fontWeight: 600,
              fontSize: 52,
              color: textColor,
              opacity: body * 0.9,
              transform: `translateY(${interpolate(body, [0, 1], [30, 0])}px)`,
              textAlign: "center",
              textShadow: "0 4px 20px rgba(0,0,0,0.35)",
            }}
          >
            {scene.body}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
