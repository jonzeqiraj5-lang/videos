import type { CalculateMetadataFunction } from "remotion";
import { FPS } from "../config";
import type { TikTokProps } from "./schema";

/** Overlap between consecutive sections, used for transitions. */
export const TRANSITION_FRAMES = 10;

export type Section =
  | { type: "hook"; from: number; duration: number }
  | { type: "scene"; index: number; from: number; duration: number }
  | { type: "outro"; from: number; duration: number };

const toFrames = (seconds: number) => Math.max(1, Math.round(seconds * FPS));

export const getSections = (props: TikTokProps): Section[] => {
  const sections: Section[] = [];
  let cursor = 0;

  const hook = toFrames(props.hookDurationInSeconds);
  sections.push({ type: "hook", from: cursor, duration: hook });
  cursor += hook;

  props.scenes.forEach((scene, index) => {
    const duration = toFrames(
      scene.durationInSeconds ?? props.defaultSceneDurationInSeconds,
    );
    sections.push({ type: "scene", index, from: cursor, duration });
    cursor += duration;
  });

  const outro = toFrames(props.outroDurationInSeconds);
  sections.push({ type: "outro", from: cursor, duration: outro });

  return sections;
};

export const getTotalDuration = (props: TikTokProps): number => {
  const sections = getSections(props);
  const last = sections[sections.length - 1];
  return last.from + last.duration;
};

export const calculateTikTokMetadata: CalculateMetadataFunction<
  TikTokProps
> = ({ props }) => {
  return { durationInFrames: getTotalDuration(props) };
};
