import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

type Props = { primaryColor: string; secondaryColor: string; accentColor: string };

/** Slowly drifting gradient with floating blurred blobs. */
export const Background: React.FC<Props> = ({ primaryColor, secondaryColor, accentColor }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  const angle = interpolate(Math.sin(t * 0.4), [-1, 1], [140, 220]);

  const blobs = [
    { color: secondaryColor, size: 900, x: 0.15, y: 0.2, speed: 0.5, phase: 0 },
    { color: accentColor, size: 600, x: 0.85, y: 0.55, speed: 0.35, phase: 2 },
    { color: primaryColor, size: 1000, x: 0.4, y: 0.9, speed: 0.45, phase: 4 },
  ];

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${angle}deg, ${primaryColor}, ${secondaryColor})`,
        overflow: "hidden",
      }}
    >
      {blobs.map((b, i) => {
        const cx = b.x * width + Math.sin(t * b.speed + b.phase) * 160;
        const cy = b.y * height + Math.cos(t * b.speed * 0.8 + b.phase) * 220;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx - b.size / 2,
              top: cy - b.size / 2,
              width: b.size,
              height: b.size,
              borderRadius: "50%",
              background: b.color,
              opacity: 0.45,
              filter: "blur(140px)",
            }}
          />
        );
      })}
      {/* subtle vignette for text contrast */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.45) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
