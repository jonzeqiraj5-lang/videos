import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TRANSITION_FRAMES } from "./timing";

/** Zooms + fades content out during the last frames of its Sequence. */
export const ExitTransition: React.FC<{ children: React.ReactNode; isLast?: boolean }> = ({
  children,
  isLast,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  if (isLast) return <AbsoluteFill>{children}</AbsoluteFill>;

  const start = durationInFrames - TRANSITION_FRAMES;
  const progress = interpolate(frame, [start, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - progress,
        transform: `scale(${1 + progress * 0.15})`,
        filter: `blur(${progress * 12}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
