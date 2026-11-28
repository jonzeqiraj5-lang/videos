import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedWords } from "./AnimatedWords";
import { fontFamily } from "./fonts";

type Props = {
  title: string;
  subtitle: string;
  handle: string;
  textColor: string;
  accentColor: string;
};

export const Outro: React.FC<Props> = ({ title, subtitle, handle, textColor, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const button = spring({ frame: frame - 14, fps, config: { damping: 9, stiffness: 140 } });
  const pulse = 1 + Math.sin(frame / 5) * 0.03 * Math.min(1, button);
  const sub = spring({ frame: frame - 22, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill
      style={{ justifyContent: "center", alignItems: "center", padding: "0 90px 200px" }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 50 }}>
        <AnimatedWords
          text={title}
          fontSize={120}
          color={textColor}
          highlightColor={accentColor}
          fontFamily={fontFamily}
        />
        <div
          style={{
            fontFamily,
            fontWeight: 900,
            fontSize: 64,
            color: "#111",
            background: accentColor,
            padding: "28px 64px",
            borderRadius: 999,
            boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
            transform: `scale(${button * pulse})`,
          }}
        >
          {handle}
        </div>
        <div
          style={{
            fontFamily,
            fontWeight: 600,
            fontSize: 50,
            color: textColor,
            opacity: sub,
            transform: `translateY(${interpolate(sub, [0, 1], [30, 0])}px)`,
          }}
        >
          {subtitle}
        </div>
      </div>
    </AbsoluteFill>
  );
};
