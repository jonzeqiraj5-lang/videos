// Step 1: load the historical PGN, validate every move with chess.js,
// check the narration script covers every move in order, and verify the
// factual claims the narrator makes. Writes chess/build/moves.json.
import { Chess } from "chess.js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NAME = process.argv[2] || "sacrifice";
const script = JSON.parse(readFileSync(join(ROOT, "scripts", `${NAME}.json`), "utf8"));
const pgn = readFileSync(join(ROOT, script.pgn ?? "game.pgn"), "utf8");
const START = script.startAfter ?? 0;

const fail = (msg) => {
  console.error(`\n✗ VALIDATION FAILED: ${msg}`);
  process.exit(1);
};
const ok = (msg) => console.log(`  ✓ ${msg}`);

// ---------- 1. Parse + replay the game ----------
const game = new Chess();
try {
  game.loadPgn(pgn, { strict: false });
} catch (e) {
  fail(`PGN did not parse: ${e.message}`);
}
const history = game.history({ verbose: true });
const headers = game.getHeaders();
const GAME = headers.White === "Donald Byrne" ? "byrne-fischer" : headers.Event === "Legal's Mate" ? "legal" : headers.Event?.startsWith("Alien Gambit") ? "alien" : "other";
if (!game.isCheckmate()) fail("final position is not checkmate");
ok(`PGN parsed: ${headers.White} vs ${headers.Black}, ${headers.Date}, ${history.length} plies`);
ok("every move is legal (replayed by chess.js) and the game ends in checkmate");

if (GAME === "byrne-fischer") {
if (history.length !== 82) fail(`expected 82 plies, got ${history.length}`);
if (headers.Result !== "0-1") fail(`unexpected result ${headers.Result}`);
if (!game.isCheckmate()) fail("final position is not checkmate");
if (history[81].san !== "Rc2#") fail(`last move is ${history[81].san}, expected Rc2#`);
ok(`PGN parsed: ${headers.White} vs ${headers.Black}, ${headers.Date}, ${history.length} plies`);
ok("every move is legal (replayed by chess.js) and the game ends in checkmate");

// Spot-check the famous moves against their move numbers
const expectAt = { 22: "Na4", 34: "Be6", 35: "Bxb6", 36: "Bxc4+", 38: "Ne2+", 40: "Nxd4+", 42: "Ne2+", 44: "Nc3+", 46: "axb6", 82: "Rc2#" };
for (const [ply, san] of Object.entries(expectAt)) {
  if (history[ply - 1].san !== san) fail(`ply ${ply} is ${history[ply - 1].san}, expected ${san}`);
}
ok("key moves are at their historical move numbers (11…Na4, 17…Be6, 18.Bxb6, 18…Bxc4+, windmill, 41…Rc2#)");
}

// ---------- 2. Track piece identities through the game ----------
const replay = new Chess();
const pieces = [];
const at = {}; // square -> piece id
for (const row of replay.board()) {
  for (const cell of row) {
    if (!cell) continue;
    const id = `${cell.color}${cell.type}-${cell.square}`;
    pieces.push({ id, color: cell.color, type: cell.type, square: cell.square });
    at[cell.square] = id;
  }
}

const plies = history.map((m, i) => {
  const ply = {
    ply: i + 1,
    moveNumber: Math.floor(i / 2) + 1,
    color: m.color,
    san: m.san,
    piece: m.piece,
    from: m.from,
    to: m.to,
    pieceId: at[m.from],
    check: m.san.includes("+"),
    mate: m.san.includes("#"),
    capture: null,
    castle: null,
    promotion: m.promotion ?? null,
    fen: m.after,
  };
  if (!ply.pieceId) fail(`no piece on ${m.from} for ${m.san}`);
  if (m.captured) {
    const capSq = m.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
    ply.capture = { square: capSq, id: at[capSq], type: m.captured };
    delete at[capSq];
  }
  delete at[m.from];
  at[m.to] = ply.pieceId;
  if (m.flags.includes("k") || m.flags.includes("q")) {
    const rank = m.color === "w" ? "1" : "8";
    const [rf, rt] = m.flags.includes("k") ? ["h", "f"] : ["a", "d"];
    ply.castle = { from: rf + rank, to: rt + rank, id: at[rf + rank] };
    delete at[rf + rank];
    at[rt + rank] = ply.castle.id;
  }
  replay.move(m.san);
  return ply;
});
ok("piece identities tracked for smooth animation (captures + castling)");

// ---------- 3. Narration script must cover every move, in order ----------
let cursor = START;
for (const cue of script.cues) {
  for (const san of cue.moves ?? []) {
    const actual = history[cursor]?.san;
    if (actual !== san) {
      fail(`cue "${cue.id}" expects ${san} but ply ${cursor + 1} is ${actual}`);
    }
    cursor++;
  }
}
if (START === 0 && cursor !== history.length) fail(`script covers ${cursor} plies, game has ${history.length}`);
ok(`narration script "${NAME}" covers plies ${START + 1}–${cursor} in the correct historical order`);

// ---------- 4. Fact-check the narrator's claims against the board ----------
const posAfter = (ply) => new Chess(history[ply - 1].after);
const checkers = (pos) => {
  const side = pos.turn();
  const kingSq = pos.board().flat().find((c) => c && c.type === "k" && c.color === side).square;
  return pos.attackers(kingSq, side === "w" ? "b" : "w");
};
const claim = (cond, text) => (cond ? ok(`claim: ${text}`) : fail(`narration claim is false: ${text}`));

let p;
if (GAME === "byrne-fischer") {
p = posAfter(32);
claim(p.attackers("b6", "w").includes("c5"), "after 16…Rfe8+ the black queen on b6 is attacked by the bishop on c5");
p = posAfter(34);
claim(p.attackers("c4", "b").includes("e6"), "17…Be6 attacks the white bishop on c4");
claim(p.attackers("b6", "w").includes("c5"), "after 17…Be6 the queen on b6 is still en prise");
p = posAfter(36);
claim(checkers(p).join() === "c4", "18…Bxc4+ is check from the bishop on c4");
p = posAfter(40);
claim(checkers(p).join() === "c4", "20…Nxd4+ is a discovered check by the bishop on c4");
p = posAfter(44);
claim(checkers(p).join() === "c4", "22…Nc3+ is a discovered check by the bishop on c4");
claim(p.attackers("d1", "b").includes("c3"), "the knight on c3 attacks the rook on d1");
p = posAfter(46);
claim(p.attackers("a3", "b").includes("a8"), "after 23…axb6 the rook on a8 attacks the white queen on a3");
p = posAfter(48);
claim(p.attackers("c3", "b").includes("g7") && p.attackers("a4", "b").includes("c3"), "after 24…Ra4: Bg7 guards Nc3, Nc3 guards Ra4");
claim(p.attackers("b4", "b").includes("a4"), "the rook on a4 attacks the queen on b4");
p = posAfter(50);
{
  const count = (color, type) => p.board().flat().filter((c) => c && c.color === color && c.type === type).length;
  claim(count("w", "q") === 1 && count("b", "q") === 0 && count("w", "b") === 0 && count("b", "b") === 2 && count("w", "r") === 1,
    "after 25…Nxd1 White has queen + rook vs Black's two bishops (Fischer won rook, two bishops, pawn for the queen)");
}
p = posAfter(68);
claim(p.get("f8")?.type === "b" && p.get("g8") === undefined, "34…Kg7 unpins the bishop on f8");
p = posAfter(80);
claim(p.moves().join() === "Kc1", "after 40…Nc3+ the only legal move is Kc1");
p = posAfter(82);
claim(p.isCheckmate() && checkers(p).join() === "c2", "41…Rc2# is mate by the rook on c2");
claim(p.attackers("c2", "b").includes("b3"), "the rook on c2 is protected by the bishop on b3");
claim(p.attackers("b1", "b").join() === "c3" && p.attackers("d1", "b").join() === "c3", "the knight covers b1 and d1");
claim(p.attackers("b2", "b").join() === "c2" && p.attackers("d2", "b").join() === "c2", "the rook covers b2 and d2");

}

if (GAME === "legal") {
  const line = history.map((m) => m.san).join(" ");
  claim(line === "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#", `move order is the classic Legal's Mate: ${line}`);
  p = posAfter(5);
  claim(p.attackers("f7", "w").includes("c4"), "3.Bc4 aims at f7");
  p = posAfter(6);
  claim(p.get("f3")?.type === "n" && !p.get("e2") && p.get("d1")?.type === "q", "3…Bg4 pins the f3 knight to the queen on d1");
  p = posAfter(9);
  claim(p.attackers("d1", "b").includes("g4"), "after 5.Nxe5 the white queen on d1 is attacked by the bishop");
  p = posAfter(10);
  claim(["c4", "e5"].every((s) => p.attackers("f7", "w").includes(s)), "after 5…Bxd1 the bishop on c4 and knight on e5 both hit f7");
  claim(new Chess(p.fen()).moves().includes("Bxf7+"), "Bxf7+ is available");
  p = posAfter(11);
  claim(p.moves().join() === "Ke7", "after 6.Bxf7+ the only legal move is Ke7");
  claim(p.attackers("f7", "w").includes("e5"), "the king cannot take on f7 because the e5 knight defends it");
  p = posAfter(13);
  claim(p.isCheckmate() && checkers(p).join() === "d5", "7.Nd5# is mate by the knight on d5");
  const att = (sq) => p.attackers(sq, "w").sort().join();
  claim(att("e6") === "f7" && att("e8") === "f7", "the bishop on f7 covers e6 and e8");
  claim(att("f6") === "d5", "the knight on d5 covers f6");
  claim(att("d7") === "e5" && att("f7") === "e5", "the knight on e5 covers d7 and protects the bishop on f7");
  claim(["d8", "f8", "d6"].every((s) => p.get(s)?.color === "b"), "Black's own queen, bishop and pawn block d8, f8 and d6");
  const wq = p.board().flat().filter((c) => c && c.color === "w" && c.type === "q").length;
  claim(wq === 0, "White mates without a queen, using two knights and a bishop");
}

if (GAME === "alien") {
  const line = history.map((m) => m.san).join(" ");
  claim(line.startsWith("e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7"), "moves 1-6 are the Alien Gambit (lichess opening database, B15)");
  p = posAfter(10);
  claim(p.attackers("f7", "w").includes("g5") && p.attackers("g5", "b").includes("h6"), "5…h6 attacks the g5 knight, which eyes f7");
  p = posAfter(11);
  claim(p.attackers("f7", "b").includes("e8"), "6.Nxf7 puts the knight next to the king, which can capture it");
  p = posAfter(13);
  claim(checkers(p).join() === "c4", "7.Bc4+ is check from the bishop");
  p = posAfter(15);
  claim(["e5", "h4"].every((s) => p.attackers(s, "w").includes("f3")), "8.Nf3 eyes e5 and h4");
  p = posAfter(17);
  claim(checkers(p).join() === "e5", "9.Ne5+ is check from the knight");
  p = posAfter(19);
  claim(checkers(p).join() === "d3", "10.Qd3+ is check along the diagonal");
  p = posAfter(20);
  claim(p.get("e4")?.type === "n" && p.get("e4")?.color === "b", "10…Ne4 blocks with the knight");
  p = posAfter(21);
  claim(checkers(p).join() === "e4", "11.Qxe4+ is check again");
  p = posAfter(22);
  claim(p.get("f5")?.type === "b", "11…Bf5 blocks with the bishop");
  p = posAfter(23);
  claim(checkers(p).join() === "f5", "12.Qxf5+ is check");
  p = posAfter(25);
  claim(p.isCheckmate() && checkers(p).join() === "g6", "13.Qxg6# is mate by the queen");
  claim(p.attackers("g6", "w").includes("e5"), "the knight on e5 protects the queen");
  claim(p.attackers("g8", "w").includes("c4"), "the bishop on c4 covers g8");
  claim(p.get("h8")?.type === "r" && p.get("h6")?.type === "p", "Black's own rook and pawn block h8 and h6");
}

// ---------- 5. Write output ----------
const outDir = join(ROOT, "build", NAME);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "moves.json"), JSON.stringify({ headers, pieces, plies, startAfter: START, endPly: cursor }, null, 2));
console.log(`\n✓ Game validated. Wrote chess/build/${NAME}/moves.json`);
