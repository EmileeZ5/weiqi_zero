"""Game review: ask KataGo about every position, then judge each move.

KataGo runs as one long-lived process that reads a JSON question per line and
answers with one JSON line per position. `judge` is plain arithmetic on those
answers, kept apart so it can be tested without the engine.
"""

from __future__ import annotations

import json
import math
import os
import queue
import shutil
import subprocess
import tempfile
import threading
from collections.abc import Callable
from pathlib import Path

from pydantic import BaseModel, Field

from weiqi_zero.engine.board import BLACK, Board, Point
from weiqi_zero.server.coach import Note, explain
from weiqi_zero.sgf import Move

COLUMNS = "ABCDEFGHJKLMNOPQRST"  # Go boards skip the letter I
VISITS = 40  # positions searched per move: quick, and already far above amateur strength
TIMEOUT = 180.0
_CONFIG = """logToStderr = false
logAllRequests = false
logAllResponses = false
reportAnalysisWinratesAs = BLACK
numAnalysisThreads = 4
numSearchThreadsPerAnalysisThread = 2
nnMaxBatchSize = 16
nnCacheSizePowerOfTwo = 18
nnMutexPoolSizePowerOfTwo = 14
"""


class Position(BaseModel):
    """The engine's view of one position, always from Black's side."""

    winrate: float  # 0 to 1
    lead: float  # points Black is ahead
    best: tuple[int, int] | None  # None means pass


class Verdict(BaseModel):
    label: str  # best, good, inaccuracy, mistake or blunder
    loss: float  # points given away by the move
    notes: list[Note] = []  # what the move does
    better: list[Note] = []  # what the engine's choice would have done


class Summary(BaseModel):
    accuracy: int  # 0 to 100
    counts: dict[str, int]


class Analysis(BaseModel):
    positions: list[Position]  # one more than the moves: the start and after each
    verdicts: list[Verdict]
    black: Summary
    white: Summary


class ReviewMove(BaseModel):
    color: str = Field(pattern="^(black|white)$")
    point: tuple[int, int] | None


class AnalysisRequest(BaseModel):
    size: int = Field(ge=9, le=19)
    moves: list[ReviewMove] = Field(min_length=1, max_length=400)
    black_setup: list[tuple[int, int]] = Field(default=[], max_length=40)
    white_setup: list[tuple[int, int]] = Field(default=[], max_length=40)
    rules: str = Field(default="chinese", pattern="^(chinese|japanese)$")


def to_gtp(point: Point | None, size: int) -> str:
    return "pass" if point is None else f"{COLUMNS[point[1]]}{size - point[0]}"


def from_gtp(text: str, size: int) -> tuple[int, int] | None:
    if text.lower() == "pass":
        return None
    return size - int(text[1:]), COLUMNS.index(text[0].upper())


def add_notes(analysis: Analysis, start: Board, moves: list[Move]) -> None:
    """Fill in what each move did, and what the better one would have done."""
    board = start.copy()
    for number, ((color, point), verdict) in enumerate(
        zip(moves, analysis.verdicts, strict=True), start=1
    ):
        verdict.notes = explain(board, color, point, number)
        best = analysis.positions[number - 1].best
        if verdict.label != "best" and best is not None:
            verdict.better = explain(board, color, best, number)
        board.passes = 0  # some records keep playing after two passes
        board.play(point, color)


def judge(moves: list[Move], positions: list[Position]) -> Analysis:
    """Compare the score before and after each move, from the mover's side."""
    verdicts = []
    for number, (color, point) in enumerate(moves):
        before, after = positions[number], positions[number + 1]
        sign = 1 if color == BLACK else -1
        loss = max(0.0, (before.lead - after.lead) * sign)
        if point == before.best:
            label, loss = "best", 0.0
        elif loss < 2:
            label = "good"
        elif loss < 5:
            label = "inaccuracy"
        elif loss < 10:
            label = "mistake"
        else:
            label = "blunder"
        verdicts.append(Verdict(label=label, loss=round(loss, 1)))

    def summary(wanted: int) -> Summary:
        mine = [v for (color, _), v in zip(moves, verdicts, strict=True) if color == wanted]
        # Our own scale: a move losing nothing scores 100, losing 7 points about 50.
        scores = [100 * math.exp(-v.loss / 10) for v in mine]
        counts = {}
        for verdict in mine:
            counts[verdict.label] = counts.get(verdict.label, 0) + 1
        return Summary(accuracy=round(sum(scores) / len(scores)) if scores else 100, counts=counts)

    return Analysis(
        positions=positions, verdicts=verdicts, black=summary(BLACK), white=summary(-BLACK)
    )


Analyser = Callable[[int, list, list, list, str], list[Position]]


class KataGo:
    """One engine process, shared by everyone, answering one game at a time."""

    def __init__(self, binary: str, model: str) -> None:
        self.command = [binary, "analysis", "-model", model, "-config"]
        self._process: subprocess.Popen | None = None
        self._lines: queue.Queue = queue.Queue()
        self._lock = threading.Lock()
        self._asked = 0

    @classmethod
    def from_env(cls) -> KataGo | None:
        """The installed engine, or None: the site works without it."""
        if os.environ.get("WEIQI_KATAGO") == "0":
            return None
        binary = shutil.which("katago")
        model = os.environ.get("WEIQI_KATAGO_MODEL")
        if binary and not model:
            share = Path(binary).resolve().parent.parent / "share" / "katago"
            model = next((str(p) for p in sorted(share.glob("kata1-b18*.bin.gz"))), None)
        return cls(binary, model) if binary and model else None

    def _start(self) -> subprocess.Popen:
        config = Path(tempfile.mkdtemp(prefix="weiqi-katago-")) / "analysis.cfg"
        config.write_text(_CONFIG)
        process = subprocess.Popen(  # a fixed command: nothing from a visitor is in it
            [*self.command, str(config)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
        )
        self._lines = queue.Queue()

        def read(lines: queue.Queue) -> None:
            for line in process.stdout:
                lines.put(line)

        threading.Thread(target=read, args=(self._lines,), daemon=True).start()
        return process

    def __call__(
        self, size: int, moves: list, black_setup: list, white_setup: list, rules: str
    ) -> list[Position]:
        with self._lock:
            if self._process is None or self._process.poll() is not None:
                self._process = self._start()
            self._asked += 1
            question = str(self._asked)
            setup = [["B", to_gtp(p, size)] for p in black_setup]
            setup += [["W", to_gtp(p, size)] for p in white_setup]
            query = {
                "id": question,
                "initialStones": setup,
                "moves": [["B" if c == BLACK else "W", to_gtp(p, size)] for c, p in moves],
                "rules": rules,
                "komi": 7.5 if rules == "chinese" else 6.5,
                "boardXSize": size,
                "boardYSize": size,
                "analyzeTurns": list(range(len(moves) + 1)),
                "maxVisits": VISITS,
            }
            found: dict[int, Position] = {}
            try:
                self._process.stdin.write(json.dumps(query) + "\n")
                self._process.stdin.flush()
                while len(found) <= len(moves):
                    reply = json.loads(self._lines.get(timeout=TIMEOUT))
                    if reply.get("id") != question:
                        continue
                    if "error" in reply:
                        raise RuntimeError(reply["error"])
                    root = reply["rootInfo"]
                    infos = sorted(reply.get("moveInfos", []), key=lambda m: m["order"])
                    found[reply["turnNumber"]] = Position(
                        winrate=round(root["winrate"], 4),
                        lead=round(root["scoreLead"], 2),
                        best=from_gtp(infos[0]["move"], size) if infos else None,
                    )
            except (queue.Empty, OSError, ValueError, KeyError) as error:
                self._process.kill()  # start fresh next time
                raise RuntimeError("the analysis engine did not answer") from error
            return [found[turn] for turn in range(len(moves) + 1)]
