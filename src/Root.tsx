import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./config";
import { TikTokVideo } from "./TikTokVideo";
import { calculateTikTokMetadata } from "./TikTokVideo/timing";
import { tiktokSchema, defaultTikTokProps } from "./TikTokVideo/schema";

export const RemotionRoot: React.FC = () => {
  return (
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
  );
};
