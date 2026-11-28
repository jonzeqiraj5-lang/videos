#!/usr/bin/env node
// Render one or more TikTok videos from JSON prop files.
//
//   node scripts/render.mjs                      -> renders every props/*.json
//   node scripts/render.mjs props/example.json   -> renders just that file
//
// Each file produces out/<name>.mp4 (+ out/<name>.png thumbnail).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { basename, extname, join } from "node:path";

const COMPOSITION = process.env.COMPOSITION || "TikTokVideo";
const OUT_DIR = process.env.OUT_DIR || "out";

// Optional: point at an existing Chrome Headless Shell instead of letting Remotion download one.
const browserFlag = process.env.BROWSER_EXECUTABLE
  ? [`--browser-executable=${process.env.BROWSER_EXECUTABLE}`]
  : [];

const args = process.argv.slice(2);
const files = args.length
  ? args
  : readdirSync("props")
      .filter((f) => f.endsWith(".json"))
      .map((f) => join("props", f));

if (files.length === 0) {
  console.error("No props files found.");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });

const run = (cmd) => {
  console.log(`\n$ npx ${cmd.join(" ")}`);
  const res = spawnSync("npx", cmd, { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status ?? 1);
};

for (const file of files) {
  if (!existsSync(file)) {
    console.error(`Props file not found: ${file}`);
    process.exit(1);
  }
  const name = basename(file, extname(file));
  run(["remotion", "render", COMPOSITION, join(OUT_DIR, `${name}.mp4`), `--props=${file}`, ...browserFlag]);
  run([
    "remotion", "still", COMPOSITION, join(OUT_DIR, `${name}.png`),
    `--props=${file}`, "--frame=45", "--image-format=png", ...browserFlag,
  ]);
}

console.log(`\nDone. Rendered ${files.length} video(s) into ./${OUT_DIR}`);
