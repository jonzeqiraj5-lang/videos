import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fontFamily as sans } from "../TikTokVideo/fonts";
import { activeCue, currentPlyIndex, type Timeline } from "./timeline";

const serif = "Playfair Display";
loadFont({ family: serif, url: staticFile("fonts/PlayfairDisplay-Variable.ttf"), weight: "400 900", format: "truetype" }).catch(() => {});

const GOLD = "#e8c170";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Cinematic vignette + letterbox gradients for text legibility. */
const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 60% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75) 100%)" }} />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.85) 100%)" }} />
  </AbsoluteFill>
);

const PlayerBar: React.FC<{ tl: Timeline; frame: number }> = ({ tl, frame }) => {
  const idx = currentPlyIndex(tl, frame);
  const ply = idx >= 0 ? tl.plies[idx] : null;
  const moveLabel = ply ? `${ply.moveNumber}${ply.color === "w" ? "." : "…"} ${ply.san}` : "";
  const toMove = !ply || ply.color === "b" ? "w" : "b";
  const u = tl.fps / 30;
  const appear = interpolate(frame, [20 * u, 45 * u], [0, 1], clamp);
  const pl = tl.players ?? { white: "Donald Byrne", whiteSub: "White", black: "Bobby Fischer", blackSub: "Black · age 13" };
  const Name: React.FC<{ name: string; sub: string; color: "w" | "b"; align: "left" | "right" }> = ({ name, sub, color, align }) => (
    <div style={{ display: "flex", flexDirection: align === "left" ? "row" : "row-reverse", alignItems: "center", gap: 18 }}>
      <div
        style={{
          width: 34, height: 34, borderRadius: 8,
          background: color === "w" ? "#efe4cf" : "#141414",
          border: `3px solid ${toMove === color ? GOLD : "rgba(255,255,255,0.25)"}`,
          boxShadow: toMove === color ? `0 0 18px ${GOLD}` : "none",
        }}
      />
      <div style={{ textAlign: align }}>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 36, color: "#fff", letterSpacing: 1 }}>{name}</div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 22, color: "rgba(255,255,255,0.6)", letterSpacing: 2, textTransform: "uppercase" }}>{sub}</div>
      </div>
    </div>
  );
  return (
    <div style={{ position: "absolute", top: 190, left: 60, right: 60, opacity: appear }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Name name={pl.white} sub={pl.whiteSub} color="w" align="left" />
        <Name name={pl.black} sub={pl.blackSub} color="b" align="right" />
      </div>
      {moveLabel ? (
        <div style={{ marginTop: 22, display: "flex", justifyContent: "center" }}>
          <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 28, color: GOLD, letterSpacing: 3, padding: "8px 26px", borderRadius: 999, border: `2px solid rgba(232,193,112,0.45)`, background: "rgba(0,0,0,0.45)" }}>
            {moveLabel}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const TitleCard: React.FC<{ tl: Timeline; frame: number }> = ({ tl, frame }) => {
  const cue = tl.cues.find((c) => c.title);
  const u = tl.fps / 30;
  if (!cue || frame > cue.end + 20 * u) return null;
  const { fps } = { fps: tl.fps };
  const s = spring({ frame: frame - 6 * u, fps, config: { damping: 200 } });
  const out = interpolate(frame, [cue.end - 10 * u, cue.end + 18 * u], [1, 0], clamp);
  const line = interpolate(frame, [18 * u, 50 * u], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 420, opacity: out }}>
      <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 30, letterSpacing: 12, color: GOLD, opacity: s, textTransform: "uppercase" }}>
        {tl.subtitle}
      </div>
      <div style={{ width: `${line * 520}px`, height: 2, background: GOLD, margin: "26px 0 18px", opacity: 0.8 }} />
      <div
        style={{
          fontFamily: serif, fontWeight: 800, fontSize: 112, lineHeight: 1.02, color: "#fff", textAlign: "center",
          padding: "0 60px", textShadow: "0 10px 50px rgba(0,0,0,0.8)",
          transform: `translateY(${(1 - s) * 40}px) scale(${1.08 - 0.08 * s})`, opacity: s,
        }}
      >
        {tl.title}
      </div>
    </AbsoluteFill>
  );
};

const Badge: React.FC<{ tl: Timeline; frame: number }> = ({ tl, frame }) => {
  const { fps } = useVideoConfig();
  const cue = activeCue(tl, frame);
  if (!cue.badge || frame < cue.badgeFrame) return null;
  const s = spring({ frame: frame - cue.badgeFrame, fps, config: { damping: 11, stiffness: 160 } });
  const u = tl.fps / 30;
  const out = interpolate(frame, [cue.end - 12 * u, cue.end], [1, 0], clamp);
  const brilliant = cue.badge.includes("!!") || cue.badge.includes("#");
  const flash = brilliant ? interpolate(frame - cue.badgeFrame, [0, 4 * u, 22 * u], [0, 0.3, 0], clamp) : 0;
  return (
    <>
      {flash > 0 ? <AbsoluteFill style={{ background: `rgba(255,220,150,${flash})`, mixBlendMode: "screen" }} /> : null}
      <div style={{ position: "absolute", top: 1150, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: out }}>
        <div
          style={{
            fontFamily: serif, fontWeight: 900, fontSize: brilliant ? 120 : 92, color: brilliant ? GOLD : "#fff",
            transform: `scale(${0.4 + 0.6 * s})`, opacity: Math.min(1, s * 1.4),
            textShadow: brilliant ? `0 0 40px rgba(232,193,112,0.8), 0 8px 30px rgba(0,0,0,0.9)` : "0 8px 30px rgba(0,0,0,0.9)",
          }}
        >
          {cue.badge}
        </div>
      </div>
    </>
  );
};

/** Karaoke-style subtitles synced to the narration timing. */
const Subtitles: React.FC<{ tl: Timeline; frame: number }> = ({ tl, frame }) => {
  const cue = activeCue(tl, frame);
  const u = tl.fps / 30;
  const cap = cue.captions.find((c) => frame >= c.start - 2 * u && frame <= c.end + 6 * u);
  if (!cap) return null;
  const appear = interpolate(frame, [cap.start - 2 * u, cap.start + 4 * u], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", top: 1360, left: 70, right: 70, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          fontFamily: sans, fontWeight: 800, fontSize: 58, lineHeight: 1.22, textAlign: "center", color: "#fff",
          padding: "18px 30px", borderRadius: 22, background: "rgba(0,0,0,0.42)",
          opacity: appear, transform: `translateY(${(1 - appear) * 14}px)`,
          textShadow: "0 4px 18px rgba(0,0,0,0.9)",
        }}
      >
        {cap.words.map((w, i) => {
          const active = frame >= w.start && frame < w.end + 2 * u;
          const spoken = frame >= w.end;
          return (
            <span key={i} style={{ color: active ? GOLD : spoken ? "#fff" : "rgba(255,255,255,0.72)", transition: "none" }}>
              {w.w}
              {i < cap.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const EndCard: React.FC<{ tl: Timeline; frame: number }> = ({ tl, frame }) => {
  const cue = tl.cues.find((c) => c.endCard);
  if (!cue || frame < cue.start) return null;
  const k = interpolate(frame, [cue.start, cue.start + tl.fps], [0, 1], clamp);
  const txt = tl.endCardText ?? { kicker: "BYRNE – FISCHER · 0–1", title: "The Game of the Century", subtitle: "New York · October 17, 1956" };
  return (
    <AbsoluteFill style={{ background: `rgba(0,0,0,${k * 0.55})`, alignItems: "center", justifyContent: "center", paddingBottom: 380 }}>
      <div style={{ opacity: k, transform: `scale(${0.94 + 0.06 * k})`, textAlign: "center" }}>
        <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 28, letterSpacing: 3, lineHeight: 1.6, color: GOLD, padding: "0 80px" }}>{txt.kicker}</div>
        <div style={{ fontFamily: serif, fontWeight: 900, fontSize: 118, color: "#fff", lineHeight: 1.02, marginTop: 24, textShadow: "0 10px 50px #000" }}>
          {txt.title}
        </div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 34, color: "rgba(255,255,255,0.75)", marginTop: 30, padding: "0 60px", letterSpacing: 3 }}>{txt.subtitle}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Overlay: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 18 * (tl.fps / 30)], [1, 0], clamp);
  const fadeOut = interpolate(frame, [tl.durationInFrames - 20 * (tl.fps / 30), tl.durationInFrames - 1], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Grade />
      <PlayerBar tl={tl} frame={frame} />
      <TitleCard tl={tl} frame={frame} />
      <Badge tl={tl} frame={frame} />
      <Subtitles tl={tl} frame={frame} />
      <EndCard tl={tl} frame={frame} />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }} />
    </AbsoluteFill>
  );
};
