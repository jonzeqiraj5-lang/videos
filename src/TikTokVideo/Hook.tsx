import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedWords } from "./AnimatedWords";
import { fontFamily } from "./fonts";

type Props = { text: string; textColor: string; accentColor: string };

export const Hook: React.FC<Props> = ({ text, textColor, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const punch = spring({ frame, fps, config: { damping: 8, stiffness: 120 } });
  const underline = spring({ frame: frame - 12, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <div style={{ transform: `scale(${interpolate(punch, [0, 1], [1.4, 1])})` }}>
        <AnimatedWords
          text={text}
          fontSize={130}
          color={textColor}
          highlightColor={accentColor}
          stagger={3}
          fontFamily={fontFamily}
        />
        <div
          style={{
            margin: "40px auto 0",
            height: 18,
            borderRadius: 9,
            background: accentColor,
            width: `${underline * 60}%`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
