import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Background } from "./Background";
import { Hook } from "./Hook";
import { Outro } from "./Outro";
import { ProgressBar, SafeZones } from "./Overlays";
import { SceneCard } from "./SceneCard";
import type { TikTokProps } from "./schema";
import { getSections } from "./timing";
import { ExitTransition } from "./Transition";

const resolveAsset = (src: string) => (/^https?:\/\//.test(src) ? src : staticFile(src));

export const TikTokVideo: React.FC<TikTokProps> = (props) => {
  const sections = getSections(props);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Background
        primaryColor={props.primaryColor}
        secondaryColor={props.secondaryColor}
        accentColor={props.accentColor}
      />

      {sections.map((section, i) => {
        const isLast = i === sections.length - 1;
        let content: React.ReactNode;
        if (section.type === "hook") {
          content = (
            <Hook text={props.hook} textColor={props.textColor} accentColor={props.accentColor} />
          );
        } else if (section.type === "scene") {
          content = (
            <SceneCard
              scene={props.scenes[section.index]}
              textColor={props.textColor}
              accentColor={props.accentColor}
            />
          );
        } else {
          content = (
            <Outro
              title={props.ctaTitle}
              subtitle={props.ctaSubtitle}
              handle={props.handle}
              textColor={props.textColor}
              accentColor={props.accentColor}
            />
          );
        }
        return (
          <Sequence
            key={i}
            from={section.from}
            durationInFrames={section.duration}
            name={section.type === "scene" ? `Scene ${section.index + 1}` : section.type}
          >
            <ExitTransition isLast={isLast}>{content}</ExitTransition>
          </Sequence>
        );
      })}

      {props.showProgressBar ? <ProgressBar color={props.accentColor} /> : null}
      {props.music ? <Audio src={resolveAsset(props.music)} volume={props.musicVolume} /> : null}
      {props.showSafeZones ? <SafeZones /> : null}
    </AbsoluteFill>
  );
};
