import { Composition } from "remotion";
import { BishopSacrifice, GameOfTheCentury, LegalsMate, timelines } from "./GameOfTheCentury";
import { AlienGambit, alienTimeline } from "./Chess2D";
import { FPS, HEIGHT, WIDTH } from "./config";
import { TikTokVideo } from "./TikTokVideo";
import { calculateTikTokMetadata } from "./TikTokVideo/timing";
import { tiktokSchema, defaultTikTokProps } from "./TikTokVideo/schema";

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition
      id="TikTokVideo"
      component={TikTokVideo}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      // Real duration is computed from the props (number of scenes etc.)
      durationInFrames={300}
      schema={tiktokSchema}
      defaultProps={defaultTikTokProps}
      calculateMetadata={calculateTikTokMetadata}
    />
    <Composition
      id="AlienGambit"
      component={AlienGambit}
      width={WIDTH}
      height={HEIGHT}
      fps={alienTimeline.fps}
      durationInFrames={alienTimeline.durationInFrames}
    />
    <Composition
      id="LegalsMate"
      component={LegalsMate}
      width={WIDTH}
      height={HEIGHT}
      fps={timelines.legalsMate.fps}
      durationInFrames={timelines.legalsMate.durationInFrames}
    />
    <Composition
      id="BishopSacrifice"
      component={BishopSacrifice}
      width={WIDTH}
      height={HEIGHT}
      fps={timelines.sacrifice.fps}
      durationInFrames={timelines.sacrifice.durationInFrames}
    />
    <Composition
      id="GameOfTheCentury"
      component={GameOfTheCentury}
      width={WIDTH}
      height={HEIGHT}
      fps={timelines.fullGame.fps}
      durationInFrames={timelines.fullGame.durationInFrames}
    />
    </>
  );
};
