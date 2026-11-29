"""Engine verification for the Alien Gambit example line (Stockfish via python-chess).

Proves, against every Black defence, that the mate after 8...Be6? is forced, and
reports the evaluations the narration relies on. Fails loudly if any claim is false.
Usage: python chess/pipeline/engine_check.py   (needs `stockfish` on PATH or STOCKFISH env)
"""
import os
import shutil
import sys

import chess
import chess.engine
import chess.pgn

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SF = os.environ.get("STOCKFISH") or shutil.which("stockfish") or "/usr/games/stockfish"


def fail(msg):
    print(f"✗ ENGINE CHECK FAILED: {msg}")
    sys.exit(1)


def main():
    with open(os.path.join(ROOT, "alien-gambit.pgn")) as fh:
        game = chess.pgn.read_game(fh)
    moves = list(game.mainline_moves())
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({"Threads": os.cpu_count() or 2})

    def pos(n):
        b = chess.Board()
        for m in moves[:n]:
            b.push(m)
        return b

    def score(b, depth=22):
        return eng.analyse(b, chess.engine.Limit(depth=depth))["score"].white()

    def mate_forced(b, n):
        """White to move: can White force mate within n moves against every defence?"""
        if n == 0:
            return False
        for mv in b.legal_moves:
            b.push(mv)
            mated = b.is_checkmate()
            b.pop()
            if mated:
                return True
        best = eng.analyse(b, chess.engine.Limit(depth=22))["pv"][0]
        b.push(best)
        ok = all(_reply(b, r, n - 1) for r in list(b.legal_moves))
        b.pop()
        return ok

    def _reply(b, r, n):
        b.push(r)
        res = mate_forced(b, n)
        b.pop()
        return res

    final = pos(len(moves))
    if not final.is_checkmate():
        fail("final position is not checkmate")
    print(f"  ✓ {len(moves)} plies, all legal, final position is checkmate")

    s = score(pos(11))
    if not (s.score() is not None and s.score() < -50):
        fail(f"expected Black to be objectively better after 6.Nxf7, got {s}")
    print(f"  ✓ after 6.Nxf7 the engine prefers Black ({s.score() / 100:+.2f}): the sacrifice is objectively risky")

    b = pos(15)
    b.push_san("e6")
    s = score(b)
    if s.is_mate() or abs(s.score()) > 150:
        fail(f"8...e6 should be a safe alternative, got {s}")
    b.pop()
    print(f"  ✓ 8...e6 was safe ({s.score() / 100:+.2f})")

    if not mate_forced(pos(16), 5):
        fail("mate in 5 after 8...Be6 is not forced")
    print("  ✓ after 8...Be6? White mates in 5 against every defence (exhaustive check)")
    eng.quit()
    print("✓ Engine check passed")


if __name__ == "__main__":
    main()
