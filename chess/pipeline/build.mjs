// One command for the whole pipeline:
//   node chess/pipeline/build.mjs [sacrifice|full-game]
// 1. validate PGN + script   2. AI narration (Kokoro TTS)
// 3. frame timeline + subtitles   4. music/SFX mix with ducking
// Then render with: npx remotion render BishopSacrifice out/video.mp4
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const name = process.argv[2] || "sacrifice";
const py = process.env.PYTHON || (existsSync(".venv/bin/python") ? ".venv/bin/python" : "python3");
const run = (cmd, args) => {
  console.log(`\n▶ ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run("node", ["chess/pipeline/validate.mjs", name]);
if (name === "alien-gambit") run(py, ["chess/pipeline/engine_check.py"]); // Stockfish proof of the example line
run(py, ["chess/pipeline/tts.py", name]);
run("node", ["chess/pipeline/timeline.mjs", name]);
run(py, ["chess/pipeline/mix.py", name]);
console.log(`\n✓ Built "${name}". Render it with npm run chess:render${name === "full-game" ? ":full" : ""}`);
