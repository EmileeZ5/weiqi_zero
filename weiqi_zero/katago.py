"""Play using KataGo (https://github.com/lightvector/KataGo), a separate program.

It is spoken to in GTP, the text protocol Go programs share: one command in,
one answer out. Turn it on by pointing WEIQI_KATAGO_MODEL at a network file.
"""

from __future__ import annotations

import atexit
import os
import random
import subprocess
import tempfile
import threading
from collections.abc import Callable
from pathlib import Path

from weiqi_zero.engine.board import BLACK, EMPTY, PASS, WHITE, Board

COLUMNS = "ABCDEFGHJKLMNOPQRST"  # no I, as on a real board
HARD_VISITS = 200
REVIEW_VISITS = 100  # searched before and after a move being judged
# How each easier level picks: the higher the temperature the looser the choice,
# and `slips` is how often it just plays somewhere near the other stones.
EASIER = {"easy": (1.8, 0.35), "medium": (1.0, 0.08)}

Move = tuple[int, int] | None


def gtp_point(point: tuple[int, int], size: int) -> str:
    row, col = point
    return f"{COLUMNS[col]}{size - row}"


def _colour(colour: int) -> str:
    return "B" if colour == BLACK else "W"


class Process:
    """A running KataGo. Calling it sends one command and returns the answer."""

    def __init__(self, command: list[str], patience: float = 120.0) -> None:
        self.command = command
        self.patience = patience  # seconds; the first answer includes loading the network
        self.process: subprocess.Popen | None = None
        atexit.register(self.close)

    def __call__(self, line: str) -> str:
        if self.process is None or self.process.poll() is not None:
            self.process = subprocess.Popen(
                self.command,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
            )
        self.process.stdin.write(line + "\n")
        self.process.stdin.flush()
        answer: list[str] = []
        # A program that hangs would hold up every game, so it is stopped instead.
        give_up = threading.Timer(self.patience, self.process.kill)
        give_up.start()
        try:
            while True:
                got = self.process.stdout.readline()
                if not got:
                    self.process.wait()
                    raise RuntimeError("KataGo stopped")
                if got.strip() == "" and answer:
                    break
                if got.strip():
                    answer.append(got.rstrip("\n"))
        finally:
            give_up.cancel()
        if not answer[0].startswith("="):
            raise RuntimeError(f"KataGo refused {line!r}: {answer[0]}")
        return "\n".join(answer)[1:].strip()

    def close(self) -> None:
        if self.process and self.process.poll() is None:
            self.process.kill()


class PerSize:
    """A separate KataGo for each board size, because one that changes size
    stalls for seconds while it gets ready again.
    """

    def __init__(self, start: Callable[[], Callable[[str], str]]) -> None:
        self.start = start
        self.running: dict[str, Callable[[str], str]] = {}
        self.size = ""

    def __call__(self, line: str) -> str:
        if line.startswith("boardsize "):
            self.size = line.split()[1]
        if self.size not in self.running:
            self.running[self.size] = self.start()
        return self.running[self.size](line)


class KataGo:
    def __init__(self, send: Callable[[str], str], rng: random.Random | None = None) -> None:
        self.send = send
        self.rng = rng or random.Random()
        self.lock = threading.Lock()  # one conversation at a time

    def best(self, board: Board) -> Move:
        """The move KataGo likes after searching."""
        with self.lock:
            self._set_up(board)
            answer = self.send(f"genmove {_colour(board.to_play)}").strip().upper()
        if answer in ("PASS", "RESIGN"):
            return PASS
        move = (board.size - int(answer[1:]), COLUMNS.index(answer[0]))
        legal = board.legal_moves()
        return move if move in legal else self.rng.choice(legal)

    def instinct(self, board: Board, temperature: float, slips: float) -> Move:
        """A move from the network's first glance, loosened to make it weaker."""
        legal = [m for m in board.legal_moves() if m is not PASS and not _own_eye(board, m)]
        if not legal:
            return PASS
        with self.lock:
            self._set_up(board)
            lines = self.send("kata-raw-nn 0").splitlines()
        start = lines.index("policy") + 1
        rows = [line.split() for line in lines[start : start + board.size]]
        weights = [_number(rows[r][c]) for r, c in legal]
        passing = _number(lines[start + board.size].split()[1])
        if passing > max(weights):
            return PASS
        if self.rng.random() < slips:
            near = [m for m in legal if any(board[n] != EMPTY for n in board.neighbors(m))]
            return self.rng.choice(near or legal)
        loosened = [w ** (1 / temperature) for w in weights]
        if not sum(loosened):
            return self.rng.choice(legal)
        return self.rng.choices(legal, weights=loosened)[0]

    def leads(
        self,
        size: int,
        black_setup: list[tuple[int, int]],
        white_setup: list[tuple[int, int]],
        moves: list[tuple[str, Move]],
        komi: float,
    ) -> list[float]:
        """How far ahead Black was after each move, in points. This is the
        network's first glance at each position, so it is quick but rough.
        """
        with self.lock:
            self._begin(size, black_setup, white_setup, komi)
            found = []
            for colour, point in moves:
                self._play(colour, point, size)
                lines = self.send("kata-raw-nn 0").splitlines()
                white = next(line.split()[1] for line in lines if line.startswith("whiteLead "))
                found.append(0.0 - float(white))
        return found

    def review_move(
        self,
        size: int,
        black_setup: list[tuple[int, int]],
        white_setup: list[tuple[int, int]],
        moves: list[tuple[str, Move]],
        komi: float,
    ) -> tuple[Move, float]:
        """Judge the last of these moves: what KataGo would have played
        instead, and how many points the move gave away compared with that.
        """
        colour, played = moves[-1]
        mine, theirs = ("B", "W") if colour == "black" else ("W", "B")
        with self.lock:
            self._begin(size, black_setup, white_setup, komi)
            self.send(f"kata-set-param maxVisits {REVIEW_VISITS}")
            for earlier in moves[:-1]:
                self._play(*earlier, size)
            best, hoped = self._search(mine, size)
            if best == played:
                return best, 0.0
            self._play(colour, played, size)
            _, got = self._search(theirs, size)
        lost = hoped - got if colour == "black" else got - hoped
        return best, round(max(0.0, lost), 1)

    def _begin(self, size: int, black_setup: list, white_setup: list, komi: float) -> None:
        self.send(f"boardsize {size}")
        self.send("clear_board")
        self.send("kata-set-rules chinese")
        self.send(f"komi {komi:g}")
        stones = [
            f"{colour} {gtp_point(point, size)}"
            for colour, points in (("B", black_setup), ("W", white_setup))
            for point in points
        ]
        if stones:
            self.send("set_position " + " ".join(stones))

    def _play(self, colour: str, point: Move, size: int) -> None:
        where = "pass" if point is PASS else gtp_point(point, size)
        self.send(f"play {'B' if colour == 'black' else 'W'} {where}")

    def _search(self, colour: str, size: int) -> tuple[Move, float]:
        """KataGo's choice for this colour, and Black's lead if it is played."""
        answer = self.send(f"kata-search_analyze {colour}")
        for report in answer.split("info ")[1:]:
            words = report.split()
            facts = dict(zip(words[0::2], words[1::2], strict=False))
            if facts.get("order") == "0":
                where = facts["move"].upper()
                if where == "PASS":
                    return PASS, float(facts["scoreLead"])
                point = (size - int(where[1:]), COLUMNS.index(where[0]))
                return point, float(facts["scoreLead"])
        raise RuntimeError("KataGo gave no move")

    def _set_up(self, board: Board) -> None:
        """Show KataGo the position. The last move is replayed rather than
        drawn, so that it knows about a ko.
        """
        self.send(f"boardsize {board.size}")
        self.send("clear_board")
        self.send("kata-set-rules chinese")
        self.send("komi 7.5")
        colour = -board.to_play
        last = None
        if board.previous is not None and not board.passes:
            placed = (board.grid == colour) & (board.previous == EMPTY)
            if placed.sum() == 1:
                rows, cols = placed.nonzero()
                last = (int(rows[0]), int(cols[0]))
        grid = board.previous if last else board.grid
        stones = [
            f"{_colour(c)} {gtp_point((r, k), board.size)}"
            for c in (BLACK, WHITE)
            for r in range(board.size)
            for k in range(board.size)
            if grid[r, k] == c
        ]
        if stones:
            self.send("set_position " + " ".join(stones))
        if last:
            self.send(f"play {_colour(colour)} {gtp_point(last, board.size)}")


def _number(text: str) -> float:
    return 0.0 if text.upper() == "NAN" else max(float(text), 0.0)


def _own_eye(board: Board, point: tuple[int, int]) -> bool:
    return all(board[n] == board.to_play for n in board.neighbors(point))


def levels(katago: KataGo) -> dict[str, Callable[[Board], Move]]:
    easier = {
        name: (lambda board, t=t, s=s: katago.instinct(board, t, s))
        for name, (t, s) in EASIER.items()
    }
    return {**easier, "hard": katago.best}


def from_env() -> KataGo | None:
    """KataGo as set up by WEIQI_KATAGO_MODEL (and, if needed, WEIQI_KATAGO,
    WEIQI_KATAGO_CONFIG and WEIQI_KATAGO_VISITS), or None when no model is named.
    """
    model = os.environ.get("WEIQI_KATAGO_MODEL")
    if not model:
        return None
    config = os.environ.get("WEIQI_KATAGO_CONFIG") or str(
        Path(model).parent / "configs" / "gtp_example.cfg"
    )
    visits = int(os.environ.get("WEIQI_KATAGO_VISITS") or HARD_VISITS)
    settings = (
        f"maxVisits={visits},ponderingEnabled=false,allowResignation=false,"
        f"reportAnalysisWinratesAs=BLACK,logToStderr=false,logAllGTPCommunication=false,logDir={tempfile.gettempdir()}/katago"
    )
    program = os.environ.get("WEIQI_KATAGO", "katago")
    command = [program, "gtp", "-model", model, "-config", config, "-override-config", settings]
    return KataGo(PerSize(lambda: Process(command)))
