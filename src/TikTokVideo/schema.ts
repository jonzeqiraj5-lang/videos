import { z } from "zod";
import { zColor } from "@remotion/zod-types";

export const sceneSchema = z.object({
  /** Small label above the headline, e.g. "Tip #1" */
  kicker: z.string().optional(),
  /** Main line of text — animated word by word */
  headline: z.string(),
  /** Optional supporting line under the headline */
  body: z.string().optional(),
  /** Optional big emoji / icon shown above the text */
  emoji: z.string().optional(),
  /** How long this scene lasts, in seconds */
  durationInSeconds: z.number().min(0.5).max(60).optional(),
});

export const tiktokSchema = z.object({
  hook: z.string().describe("Big opening line shown in the first seconds"),
  hookDurationInSeconds: z.number().min(0.5).max(10),
  scenes: z.array(sceneSchema),
  defaultSceneDurationInSeconds: z.number().min(0.5).max(60),
  ctaTitle: z.string(),
  ctaSubtitle: z.string(),
  handle: z.string(),
  outroDurationInSeconds: z.number().min(0.5).max(10),
  primaryColor: zColor(),
  secondaryColor: zColor(),
  accentColor: zColor(),
  textColor: zColor(),
  /** File name inside /public or a full https:// URL. Leave empty for no music. */
  music: z.string(),
  musicVolume: z.number().min(0).max(1),
  showProgressBar: z.boolean(),
  /** Draws TikTok UI safe-zone guides. Keep false for final renders. */
  showSafeZones: z.boolean(),
});

export type TikTokProps = z.infer<typeof tiktokSchema>;
export type Scene = z.infer<typeof sceneSchema>;

export const defaultTikTokProps: TikTokProps = {
  hook: "3 habits that *changed* my life",
  hookDurationInSeconds: 2.5,
  scenes: [
    {
      kicker: "Habit #1",
      emoji: "🌅",
      headline: "Wake up at the *same time* every day",
      body: "Your body loves a rhythm.",
    },
    {
      kicker: "Habit #2",
      emoji: "📵",
      headline: "No phone for the *first hour*",
      body: "Own your morning before the feed does.",
    },
    {
      kicker: "Habit #3",
      emoji: "🚶",
      headline: "Walk *10 minutes* after every meal",
      body: "Small steps, huge results.",
    },
  ],
  defaultSceneDurationInSeconds: 3,
  ctaTitle: "Follow for *more*",
  ctaSubtitle: "New tips every day",
  handle: "@yourhandle",
  outroDurationInSeconds: 2.5,
  primaryColor: "#7C3AED",
  secondaryColor: "#DB2777",
  accentColor: "#FACC15",
  textColor: "#FFFFFF",
  music: "",
  musicVolume: 0.6,
  showProgressBar: true,
  showSafeZones: false,
};
