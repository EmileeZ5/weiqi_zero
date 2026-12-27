"""The game library: a searchable SQLite index of many game records.

The records themselves are not part of the repository. Build the index from a
folder of .sgf files with:

    python -m weiqi_zero.server.library <folder>
"""

from __future__ import annotations

import os
import re
import sqlite3
import sys
from contextlib import closing
from itertools import product
from pathlib import Path

from pydantic import BaseModel

from weiqi_zero.server.study import Replay, replay_view
from weiqi_zero.sgf import SgfGame, parse_sgf

LIBRARY_PATH = Path(os.environ.get("WEIQI_LIBRARY", Path(__file__).parents[2] / "data" / "library.db"))
PAGE_SIZE = 50
_SAME_GAME = 80  # no two games between the same players share this many moves
_SKIPPED_FOLDERS = {"training", "other_sizes"}  # computer practice games and tiny boards
_KOMI = re.compile(r"KM\[\s*(-?[0-9.]+)\s*\]")


class LibraryGame(BaseModel):
    id: int
    black: str
    white: str
    result: str
    date: str
    event: str
    moves: int


class LibraryPage(BaseModel):
    total: int
    page: int
    pages: int
    games: list[LibraryGame]


def _shape(game: SgfGame) -> tuple:
    """The opening of a game, the same however the board was turned or mirrored."""
    last = game.size - 1

    def turned(point, flip_row, flip_col, swap):
        if point is None:
            return (-1, -1)
        row, col = point
        row, col = (last - row if flip_row else row), (last - col if flip_col else col)
        return (col, row) if swap else (row, col)

    return min(
        (
            tuple(sorted(turned(p, *way) for p in game.black_setup)),
            tuple((color, turned(p, *way)) for color, p in game.moves[:_SAME_GAME]),
        )
        for way in product((False, True), repeat=3)
    )


def build_library(folder: Path, database: Path) -> int:
    """Index every game under `folder`, replacing `database`. Return how many."""
    database.parent.mkdir(parents=True, exist_ok=True)
    draft = database.with_suffix(".building")
    draft.unlink(missing_ok=True)
    found: dict[tuple, tuple] = {}
    for base, folders, files in os.walk(folder):  # does not follow linked folders
        folders[:] = sorted(set(folders) - _SKIPPED_FOLDERS)
        for name in sorted(files):
            if not name.endswith(".sgf"):
                continue
            text = (Path(base) / name).read_text(encoding="utf-8", errors="replace")
            try:
                game = parse_sgf(text)
            except ValueError:
                continue
            if not game.moves:
                continue
            year = re.match(r"\d{3,4}", game.date)
            year = int(year[0]) if year else None
            # The archive keeps many games more than once, sometimes recorded
            # further in one copy than another: keep the longest.
            key = (year, _shape(game))
            if key in found and found[key][6] >= len(game.moves):
                continue
            found[key] = (
                f"{game.black} {game.black_rank}".strip(),
                f"{game.white} {game.white_rank}".strip(),
                game.result, game.date, year, game.event, len(game.moves), text,
            )
    rows = list(found.values())
    with closing(sqlite3.connect(draft)) as db, db:
        db.execute(
            "CREATE TABLE games (id INTEGER PRIMARY KEY, black TEXT, white TEXT, result TEXT,"
            " date TEXT, year INTEGER, event TEXT, moves INTEGER, sgf TEXT)"
        )
        # Numbered oldest first, so the order games are shown in is the order of their ids.
        rows.sort(key=lambda row: (row[4] is None, row[3], row[0]))
        db.executemany(
            "INSERT INTO games (black, white, result, date, year, event, moves, sgf)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            rows,
        )
        db.execute("CREATE INDEX games_year ON games (year)")
    draft.replace(database)
    return len(rows)


def _open(database: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"{database.resolve().as_uri()}?mode=ro", uri=True)


def _like(text: str) -> str:
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def search_library(
    database: Path, player: str = "", opponent: str = "", event: str = "",
    since: int | None = None, until: int | None = None, page: int = 1, newest: bool = False,
) -> LibraryPage:
    if not database.is_file():
        return LibraryPage(total=0, page=page, pages=0, games=[])
    wheres, values = [], []
    for name in (player.strip(), opponent.strip()):
        if name:
            wheres.append("(black LIKE ? ESCAPE '\\' OR white LIKE ? ESCAPE '\\')")
            values += [_like(name)] * 2
    if event.strip():
        # From the start of a word: "Ing" is the Ing Cup, not every "Meeting".
        wheres.append("' ' || event LIKE ? ESCAPE '\\'")
        values.append(f"% {_like(event.strip())[1:]}")
    if since is not None:
        wheres.append("year >= ?")
        values.append(since)
    if until is not None:
        wheres.append("year <= ?")
        values.append(until)
    where = f" WHERE {' AND '.join(wheres)}" if wheres else ""
    with closing(_open(database)) as db:
        total = db.execute(f"SELECT COUNT(*) FROM games{where}", values).fetchone()[0]
        rows = db.execute(
            f"SELECT id, black, white, result, date, event, moves FROM games{where}"
            f" ORDER BY id {'DESC' if newest else 'ASC'} LIMIT ? OFFSET ?",
            [*values, PAGE_SIZE, (page - 1) * PAGE_SIZE],
        ).fetchall()
    fields = list(LibraryGame.model_fields)
    return LibraryPage(
        total=total, page=page, pages=(total + PAGE_SIZE - 1) // PAGE_SIZE,
        games=[LibraryGame(**dict(zip(fields, row, strict=True))) for row in rows],
    )


def library_game(database: Path, game_id: int) -> Replay | None:
    """The game ready to step through, or None. Raise ValueError if it can't be replayed."""
    if not database.is_file():
        return None
    with closing(_open(database)) as db:
        row = db.execute("SELECT sgf FROM games WHERE id = ?", (game_id,)).fetchone()
    if row is None:
        return None
    komi = _KOMI.search(row[0])
    try:
        points = float(komi[1]) if komi else None
    except ValueError:
        points = None
    # Some files write komi as 375 (for 3 3/4 stones): leave what isn't points out.
    return replay_view(row[0]).model_copy(update={"komi": points if points is not None and -50 <= points <= 50 else None})


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(f"{build_library(Path(sys.argv[1]), LIBRARY_PATH)} games indexed in {LIBRARY_PATH}")
