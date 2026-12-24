"""The shapes and helpers for studying: game replays and puzzles."""

from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, Field

from weiqi_zero.puzzles import Puzzle
from weiqi_zero.sgf import parse_sgf, replay_moves

# Game files (.sgf) placed here are listed on the Games page.
RECORDS_DIR = Path(__file__).parent.parent / "records"

_NAMES = {1: "black", -1: "white"}
Point = tuple[int, int]


class SgfUpload(BaseModel):
    sgf: str = Field(min_length=1, max_length=100_000)


class RecordSummary(BaseModel):
    id: str
    size: int
    black: str
    white: str
    result: str
    date: str
    event: str
    moves: int


class ReplayMove(BaseModel):
    color: str
    point: Point | None  # None is a pass
    captured: list[Point]


class Replay(BaseModel):
    size: int
    black: str
    white: str
    result: str
    date: str
    event: str
    black_setup: list[Point]
    white_setup: list[Point]
    moves: list[ReplayMove]
    rules: str = "chinese"  # how the game is counted
    komi: float | None = None
    id: str = ""  # set for games the server holds, so they can be linked to


class PuzzleState(BaseModel):
    id: str
    title: str
    level: str
    board: list[list[int]]
    target: Point
    moves: int
    kind: str


class PuzzleHint(BaseModel):
    point: Point | None


class PuzzleList(BaseModel):
    daily: str
    puzzles: list[PuzzleState]


class PuzzleTry(BaseModel):
    moves: list[Point] = Field(max_length=10)  # Black's moves so far


class PuzzleResult(BaseModel):
    status: str
    board: list[list[int]]
    reply: Point | None


def _named(name: str, rank: str) -> str:
    return f"{name} {rank}".strip()


def replay_view(text: str) -> Replay:
    """Everything the browser needs to step through a game."""
    game = parse_sgf(text)
    return Replay(
        size=game.size,
        black=_named(game.black, game.black_rank),
        white=_named(game.white, game.white_rank),
        result=game.result,
        date=game.date,
        event=game.event,
        black_setup=game.black_setup,
        white_setup=game.white_setup,
        moves=[
            ReplayMove(color=_NAMES[s.color], point=s.point, captured=s.captured)
            for s in replay_moves(game)
        ],
    )


def load_records(folder: Path | None = None) -> dict[str, tuple[RecordSummary, Replay]]:
    """Read every .sgf file in the folder once. Damaged files are skipped."""
    records = {}
    for path in sorted((folder or RECORDS_DIR).glob("*.sgf")):
        try:
            replay = replay_view(path.read_text(encoding="utf-8", errors="replace"))
        except ValueError as error:
            print(f"skipping {path.name}: {error}")
            continue
        summary = RecordSummary(
            id=path.stem,
            moves=len(replay.moves),
            **replay.model_dump(include={"size", "black", "white", "result", "date", "event"}),
        )
        records[path.stem] = (summary, replay)
    return records


def puzzle_state(puzzle: Puzzle) -> PuzzleState:
    return PuzzleState(
        id=puzzle.id,
        title=puzzle.title,
        level=puzzle.level,
        board=puzzle.board().grid.tolist(),
        target=puzzle.target,
        moves=puzzle.moves,
        kind=puzzle.kind,
    )
