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

---

# 3D Chess Videos — Byrne vs Fischer, 1956

A cinematic 3D chess pipeline (Remotion + three.js) with an AI narrator, synced subtitles, original music and sound effects.

| Composition | Script | Length |
|---|---|---|
| `AlienGambit` | `chess/scripts/alien-gambit.json` | exactly 90 s at 60 fps, **2D board** (`src/Chess2D`): the Alien Gambit with an engine-checked example line |
| `LegalsMate` | `chess/scripts/legals-mate.json` | exactly 90 s at 60 fps, Chess.com green board: the Legal's Mate trap |
| `BishopSacrifice` | `chess/scripts/sacrifice.json` | 20 s: 17…Be6!!, the windmill, and why the queen sacrifice wins |
| `GameOfTheCentury` | `chess/scripts/full-game.json` | full game, about 6 min |

**Render in the cloud:** Actions → **Render 3D chess video** → Run workflow → pick the video. Tick **rebuild** if you edited a script. Download the MP4 from the run's Artifacts. The 20 s clip takes roughly 15–30 min on a GitHub runner, because 3D is rendered on the CPU.

## Pipeline

```bash
npm run chess:build     # 1-4 below for the 20 s clip   (chess:build:full for the whole game)
npm run chess:render    # -> out/fischer-queen-sacrifice.mp4
```

1. **`validate.mjs`** loads `chess/game.pgn` (from Wikipedia's article on the game), replays every move with **chess.js**, checks that the script's moves match the real game in order, and fact-checks the narrator's claims against the board, e.g. "20…Nxd4+ is a discovered check from c4".
2. **`tts.py`** generates the narration with **Kokoro** (an open-source neural TTS model, voice `bm_george`), running locally. **No API key or account is needed.** The model (~330 MB) downloads from huggingface.co on first run. Unchanged lines are cached.
3. **`timeline.mjs`** builds a frame-accurate timeline from the move timing, camera shots, arrows, highlights and word-level subtitle timing.
4. **`mix.py`** mixes the narration with procedurally generated cinematic music (no licensing issues) and sound effects (piece clacks, captures, checks, impacts). It ducks the music by about 13 dB while the narrator speaks and masters to about -14 LUFS (TikTok loudness).

Python setup: `python3 -m venv .venv && .venv/bin/pip install -r chess/requirements.txt`

## Editing a video

Edit `chess/scripts/*.json`. Each cue has narration `text`, optional `moves` (must be the real SAN moves in order, or validation fails), `shot` (camera preset or `{focus, dist, elev, az, drift}`), `arrows`, `highlights`, `badge`, `sfx`, `speed` (below 1 means slow motion) and `pause`. Words in `pronunciations` are respelled for the voice only; subtitles keep the real spelling. `startAfter` starts the clip from a later position in the game. Other script options: `pgn` (which game file), `theme` (`wood` or `green`), `fps`, `duration` (exact total length in seconds), per-cue `at` (pin a section to an exact second), `players` and `endCard` text.

### 2D board (Alien Gambit)

`src/Chess2D` is a 2D renderer (no WebGL, so it renders much faster): emerald #174B3A and cream #E9DFC5 squares, charcoal #26382E frame, ivory/charcoal Staunton pieces. Pieces glide between squares, and captured pieces fly to a tray instead of vanishing. Camera zooms and pans, arrows animate (knight arrows are L-shaped), and moves are highlighted.

Moves 1–6 are the Alien Gambit as listed in the lichess opening database (B15) and on Wikipedia. Moves 7–13 are an example continuation, not a historical game. `chess/pipeline/engine_check.py` proves with Stockfish that mate is forced after 8…Be6?, and that 8…e6 was safe. The video labels this part "EXAMPLE LINE · ENGINE-CHECKED".

Piece artwork: "cburnett" set by Colin M.L. Burnett (GPLv2+ / BSD / GFDL), recoloured. See `public/pieces2d/LICENSE.txt`.
