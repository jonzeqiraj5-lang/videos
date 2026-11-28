# TikTok Video Factory (Remotion)

Create, render and export animated **9:16 TikTok videos (1080×1920, 30 fps, H.264 MP4)** with [Remotion](https://www.remotion.dev) — entirely in the cloud via GitHub Actions. No laptop needed.

## Make a video without a laptop

1. In GitHub (works from the phone app or browser), copy `props/example.json` to a new file like `props/my-video.json` and edit the text/colors.
2. Commit it. The **Render TikTok videos** workflow runs automatically.
3. Open **Actions → the latest run → Artifacts** and download `tiktok-videos-N`. It contains `my-video.mp4` plus a `my-video.png` thumbnail.

Or run it by hand: **Actions → Render TikTok videos → Run workflow** and either
- set **props_file** (e.g. `props/my-video.json`), or
- paste a full JSON object into **props_json** for a one-off video, or
- leave both empty to render every file in `props/`.

Artifacts are kept for 30 days.

## Editing a video (`props/*.json`)

| Field | What it does |
|---|---|
| `hook` | Big opening line (first seconds — the scroll-stopper) |
| `scenes[]` | One card per point: `kicker`, `emoji`, `headline`, `body`, optional `durationInSeconds` |
| `ctaTitle`, `ctaSubtitle`, `handle` | End card |
| `primaryColor`, `secondaryColor`, `accentColor`, `textColor` | Brand colors |
| `music` | File name in `public/` (e.g. `music.mp3`) or an `https://` URL. `""` = silent |
| `musicVolume` | 0–1 |
| `*DurationInSeconds` | Timing; total length is calculated automatically |
| `showProgressBar` | Thin progress bar at the top |
| `showSafeZones` | Red overlays where TikTok's UI covers the video — preview only, keep `false` for final renders |

Wrap words in `*asterisks*` to highlight them in the accent color, e.g. `"Walk *10 minutes* after every meal"`.

All fields are optional when rendering — missing ones fall back to the defaults in `src/TikTokVideo/schema.ts`.

## Local development (optional)

```bash
npm install
npm run dev              # Remotion Studio: live preview + visual prop editor
npm run render           # out/video.mp4 with default props
npm run render:props     # every props/*.json -> out/<name>.mp4 + .png
node scripts/render.mjs props/example.json   # just one
```

Requires Node 18+. Remotion downloads its own headless Chrome on first render (`npm run browser:ensure`). To use a browser you already have, set `BROWSER_EXECUTABLE=/path/to/chrome-headless-shell`.

## Project layout

```
src/
  index.ts              registerRoot
  Root.tsx              registers the "TikTokVideo" composition (1080x1920 @ 30fps)
  config.ts             width / height / fps
  TikTokVideo/
    index.tsx           main composition: background, sections, overlays, music
    schema.ts           zod schema + default props (editable in Studio)
    timing.ts           computes section timing and total duration from props
    Hook.tsx, SceneCard.tsx, Outro.tsx, Background.tsx, AnimatedWords.tsx, ...
props/                  one JSON file per video
public/                 static assets (fonts, music, images) — use staticFile()
scripts/render.mjs      batch render script used by CI
remotion.config.ts      output settings: h264, yuv420p, bt709, CRF 18, AAC
.github/workflows/render.yml   cloud rendering
```

Output settings follow TikTok's recommendations: MP4, H.264, yuv420p, AAC audio, 1080×1920. The font (Montserrat, OFL license) is bundled in `public/fonts` so renders don't depend on an external font service.

## Adding a new template

Create a component in `src/`, register another `<Composition id="MyTemplate" width={1080} height={1920} fps={30} …/>` in `src/Root.tsx`, and render it with `COMPOSITION=MyTemplate node scripts/render.mjs props/x.json`.

## Scaling up (optional)

GitHub Actions renders a 15–60 s video in a few minutes. For many videos or very long ones, Remotion also supports distributed rendering on [AWS Lambda](https://www.remotion.dev/docs/lambda) or [Google Cloud Run](https://www.remotion.dev/docs/cloudrun) — this project's composition works there unchanged.

## License note

Remotion is free for individuals and small companies (≤3 employees); larger companies need a [company license](https://www.remotion.pro/license).
