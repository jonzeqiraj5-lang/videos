import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Html5Audio, staticFile, useVideoConfig } from "remotion";
import { Overlay } from "./Overlay";
import { ChessScene } from "./three/ChessScene";
import type { Timeline } from "./timeline";
import fullGame from "./data/full-game.json";
import sacrifice from "./data/sacrifice.json";
import legalsMate from "./data/legals-mate.json";

export const timelines = {
  sacrifice: sacrifice as unknown as Timeline,
  fullGame: fullGame as unknown as Timeline,
  legalsMate: legalsMate as unknown as Timeline,
};

export const ChessVideo: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#050506" }}>
      <ThreeCanvas width={width} height={height} shadows="soft" gl={{ antialias: true }} camera={{ fov: 40, position: [0, 14, 14] }}>
        <ChessScene tl={tl} />
      </ThreeCanvas>
      <Overlay tl={tl} />
      <Html5Audio src={staticFile(`chess/${tl.name}.m4a`)} />
    </AbsoluteFill>
  );
};

export const BishopSacrifice: React.FC = () => <ChessVideo tl={timelines.sacrifice} />;
export const LegalsMate: React.FC = () => <ChessVideo tl={timelines.legalsMate} />;
export const GameOfTheCentury: React.FC = () => <ChessVideo tl={timelines.fullGame} />;
