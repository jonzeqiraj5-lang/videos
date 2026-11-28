import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

type Props = {
  text: string;
  fontSize: number;
  color: string;
  highlightColor?: string;
  /** Delay before the first word, in frames */
  delay?: number;
  /** Frames between words */
  stagger?: number;
  fontWeight?: number;
  fontFamily: string;
};

/** Splits text into words; anything between *asterisks* (one or more words) is highlighted. */
const tokenize = (text: string) => {
  const tokens: { word: string; highlighted: boolean }[] = [];
  text.split("*").forEach((chunk, i) => {
    const highlighted = i % 2 === 1;
    chunk
      .split(/\s+/)
      .filter(Boolean)
      .forEach((word) => tokens.push({ word, highlighted }));
  });
  return tokens;
};

/** Pops in a sentence word by word. Wrap words in *asterisks* to highlight them. */
export const AnimatedWords: React.FC<Props> = ({
  text,
  fontSize,
  color,
  highlightColor,
  delay = 0,
  stagger = 4,
  fontWeight = 900,
  fontFamily,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = tokenize(text);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: fontSize * 0.28,
        rowGap: fontSize * 0.05,
        fontFamily,
        fontSize,
        fontWeight,
        lineHeight: 1.1,
        textAlign: "center",
        letterSpacing: -fontSize * 0.02,
      }}
    >
      {words.map(({ word, highlighted }, i) => {
        const progress = spring({
          frame: frame - delay - i * stagger,
          fps,
          config: { damping: 12, stiffness: 180, mass: 0.6 },
        });
        const y = interpolate(progress, [0, 1], [60, 0]);
        const scale = interpolate(progress, [0, 1], [0.6, 1]);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              color: highlighted && highlightColor ? highlightColor : color,
              opacity: Math.min(1, progress * 1.5),
              transform: `translateY(${y}px) scale(${scale})`,
              textShadow: "0 8px 30px rgba(0,0,0,0.35)",
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
