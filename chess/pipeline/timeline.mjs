// Step 3: combine script + validated moves + narration durations into a
// frame-accurate timeline used by both the Remotion video and the audio mixer.
// Writes src/GameOfTheCentury/data/timeline.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NAME = process.argv[2] || "sacrifice";
const OUT = join(ROOT, "..", "src", "GameOfTheCentury", "data", `${NAME}.json`);

const script = JSON.parse(readFileSync(join(ROOT, "scripts", `${NAME}.json`), "utf8"));
const FPS = script.fps ?? 30;
const BUILD = join(ROOT, "build", NAME);
const { pieces, plies, headers, startAfter } = JSON.parse(readFileSync(join(BUILD, "moves.json"), "utf8"));
const narration = JSON.parse(readFileSync(join(BUILD, "narration.json"), "utf8"));
const lineById = Object.fromEntries(narration.lines.map((l) => [l.id, l]));

// Pacing (seconds)
// Pacing (seconds) — a script can override these with "pacing": {...}
const pace = script.pacing ?? {};
const INTRO_LEAD = pace.introLead ?? 1.6; // title builds before the narrator speaks
const PLY_TIME = pace.plyTime ?? 0.95; // a normal move
const PLY_GAP = pace.plyGap ?? 0.22; // pause between moves inside one cue
const NARR_DELAY = pace.narrDelay ?? 0.2;
const CUE_GAP = pace.cueGap ?? 0.4;
const SHOT_TRANSITION = pace.shotTransition ?? 1.5;
const OUTRO_TAIL = pace.tail ?? 1.5;

const f = (s) => Math.round(s * FPS);

// Split narration into caption chunks (max ~6 words, break after punctuation)
const captionsFor = (line, startSec) => {
  const chunks = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    chunks.push({
      start: f(startSec + cur[0].start),
      end: f(startSec + cur[cur.length - 1].end),
      words: cur.map((w) => ({ w: w.w, start: f(startSec + w.start), end: f(startSec + w.end) })),
    });
    cur = [];
  };
  for (const w of line.words) {
    cur.push(w);
    const punct = /[.!?]$/.test(w.w);
    const soft = /[,;:]$/.test(w.w);
    if (punct || cur.length >= 6 || (soft && cur.length >= 3)) flush();
  }
  flush();
  return chunks;
};

let t = 0;
let plyIndex = 0;
const cues = [];
const timedPlies = [];
// Moves before the clip starts are applied instantly, before frame 0.
for (; plyIndex < startAfter; plyIndex++) {
  const tp = { ...plies[plyIndex], start: -1000 + plyIndex * 2, duration: 1 };
  delete tp.fen;
  timedPlies.push(tp);
}
const shots = [];
const sfx = [];
const voice = [];
const sections = [];

script.cues.forEach((cue, i) => {
  let start = i === 0 ? 0 : t;
  if (cue.at !== undefined) {
    if (start > cue.at + 0.05) console.warn(`  ! cue "${cue.id}" planned at ${cue.at}s but previous content runs to ${start.toFixed(2)}s`);
    start = Math.max(start, cue.at);
  }
  const speed = cue.speed ?? 1;
  const moveTime = PLY_TIME / speed;
  const gap = PLY_GAP / Math.min(1, speed);
  const n = cue.moves?.length ?? 0;
  const movesStart = start + (i === 0 ? INTRO_LEAD : 0.15);

  const thisPlies = [];
  for (let k = 0; k < n; k++) {
    const p = plies[plyIndex++];
    const s = movesStart + k * (moveTime + gap);
    const tp = { ...p, start: f(s), duration: f(moveTime) };
    delete tp.fen;
    thisPlies.push(tp);
    timedPlies.push(tp);
    const land = s + moveTime * 0.82;
    let kind = p.capture ? "capture" : p.castle ? "castle" : "move";
    if (p.mate) kind = "mate";
    else if (p.check) kind = p.capture ? "capturecheck" : "check";
    sfx.push({ frame: f(land), kind });
  }
  const movesEnd = n ? movesStart + n * moveTime + (n - 1) * gap : start;

  const line = cue.text ? lineById[cue.id] : null;
  if (cue.text && !line) throw new Error(`missing narration for ${cue.id} — run tts.py`);
  const narrStart = (cue.moveFirst ? movesEnd + 0.2 : i === 0 ? start + INTRO_LEAD : start + NARR_DELAY);
  const narrEnd = line ? narrStart + line.duration : narrStart;
  const end = Math.max(narrEnd, movesEnd) + CUE_GAP + (cue.pause ?? 0);

  if (line) voice.push({ id: cue.id, file: line.file, frame: f(narrStart), duration: f(line.duration) });

  if (cue.shot) shots.push({ frame: f(start), shot: cue.shot, transition: f(i === 0 ? 0.01 : SHOT_TRANSITION) });

  if (cue.sfx) {
    const at = n ? thisPlies[0].start : f(start);
    sfx.push({ frame: at, kind: cue.sfx });
  }

  sections.push({ section: cue.section, start: f(start), end: f(end) });

  cues.push({
    id: cue.id,
    section: cue.section,
    start: f(start),
    end: f(end),
    narrStart: f(narrStart),
    narrEnd: f(narrEnd),
    text: cue.text ?? null,
    captions: line ? captionsFor(line, narrStart) : [],
    arrows: cue.arrows ?? [],
    highlights: cue.highlights ?? [],
    badge: cue.badge ?? null,
    badgeFrame: n ? thisPlies[n - 1].start + Math.round(thisPlies[n - 1].duration * 0.8) : f(start),
    title: !!cue.title,
    endCard: !!cue.endCard,
  });
  t = end;
});

let durationInFrames = f(t + OUTRO_TAIL);
if (script.duration) {
  if (t > script.duration + 0.01) throw new Error(`content runs ${t.toFixed(2)}s, longer than duration ${script.duration}s`);
  durationInFrames = f(script.duration);
  cues[cues.length - 1].end = durationInFrames;
  sections[sections.length - 1].end = durationInFrames;
}

// Merge consecutive cues with the same section into music sections
const music = [];
for (const s of sections) {
  const last = music[music.length - 1];
  if (last && last.section === s.section) last.end = s.end;
  else music.push({ ...s });
}

const timeline = {
  name: NAME,
  title: script.title,
  theme: script.theme ?? "wood",
  exampleFromPly: script.exampleFromPly ?? null,
  players: script.players ?? null,
  endCardText: script.endCard ?? null,
  subtitle: script.subtitle,
  fps: FPS,
  durationInFrames,
  headers,
  pieces,
  plies: timedPlies,
  cues,
  shots,
  sfx,
  voice,
  music,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(timeline));
console.log(`✓ Timeline: ${cues.length} cues, ${timedPlies.length} plies, ${(durationInFrames / FPS).toFixed(1)}s -> src/GameOfTheCentury/data/${NAME}.json`);
