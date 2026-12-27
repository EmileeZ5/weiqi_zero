"""Read SGF, the text format Go games are recorded in, and replay them.

A record looks like (;SZ[19]PB[Black's name];B[pd];W[dd]...). Each ";" starts a
node, a node holds properties such as B[pd], and "(" starts a variation. Only
the main line (the first variation) is kept.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board, Point

# One token: a bracket, a node marker, a property name, or a [value].
_TOKEN = re.compile(r"\s*(?:([();])|([A-Za-z]+)|\[((?:\\.|[^\\\]])*)\])", re.DOTALL)

Move = tuple[int, Point | None]  # colour, point (None is a pass)


@dataclass
class SgfGame:
    size: int = 19
    black: str = "Black"
    white: str = "White"
    black_rank: str = ""
    white_rank: str = ""
    result: str = ""
    date: str = ""
    event: str = ""
    black_setup: list[Point] = field(default_factory=list)  # handicap stones
    white_setup: list[Point] = field(default_factory=list)
    moves: list[Move] = field(default_factory=list)
    komi: float | None = None


@dataclass
class Step:
    color: int
    point: Point | None
    captured: list[Point]


def _main_line(text: str) -> list[dict[str, list[str]]]:
    """The nodes of the first variation, each as {property: values}."""
    text = text.strip()
    if not text.startswith("("):
        raise ValueError("this is not an SGF file")
    nodes: list[dict[str, list[str]]] = []
    name = None
    position = 0
    while position < len(text):
        token = _TOKEN.match(text, position)
        if token is None:
            raise ValueError("the SGF file is damaged")
        position = token.end()
        mark, key, value = token.groups()
        if mark == ")":
            return nodes  # the first branch to close is the end of the main line
        if mark == ";":
            nodes.append({})
            name = None
        elif key is not None:
            name = key.upper()
        elif value is not None:
            if not nodes or name is None:
                raise ValueError("the SGF file is damaged")
            nodes[-1].setdefault(name, []).append(re.sub(r"\\(.)", r"\1", value, flags=re.DOTALL))
    raise ValueError("the SGF file ends too soon")


def _point(value: str, size: int) -> Point | None:
    """"pd" means column p, row d. An empty value (or "tt") is a pass."""
    if value == "" or (value == "tt" and size <= 19):
        return PASS
    if len(value) != 2:
        raise ValueError(f"bad point {value!r}")
    col, row = (ord(letter) - ord("a") for letter in value)
    if not (0 <= row < size and 0 <= col < size):
        raise ValueError(f"point {value!r} is off the board")
    return (row, col)


def parse_sgf(text: str) -> SgfGame:
    """Turn the text of an SGF file into an SgfGame. Raise ValueError if it isn't one."""
    nodes = _main_line(text)
    if not nodes:
        raise ValueError("the SGF file has no game in it")

    def first(key: str, default: str = "") -> str:
        return nodes[0].get(key, [default])[0].strip()

    size_text = first("SZ", "19")
    if not size_text.isdigit() or not 2 <= int(size_text) <= 19:
        raise ValueError(f"unsupported board size {size_text!r}")
    game = SgfGame(
        size=int(size_text),
        black=first("PB") or "Black",
        white=first("PW") or "White",
        black_rank=first("BR"),
        white_rank=first("WR"),
        result=first("RE"),
        date=first("DT"),
        event=first("EV") or first("GN"),
        komi=_komi(first("KM")),
    )
    for node in nodes:
        game.black_setup += [p for v in node.get("AB", []) if (p := _point(v, game.size))]
        game.white_setup += [p for v in node.get("AW", []) if (p := _point(v, game.size))]
        for key, color in (("B", BLACK), ("W", WHITE)):
            for value in node.get(key, []):
                game.moves.append((color, _point(value, game.size)))
    return game


def replay_moves(game: SgfGame) -> list[Step]:
    """Play the record on a real board, noting what each move captures."""
    board = Board(game.size)
    for point in game.black_setup:
        board.grid[point] = BLACK
    for point in game.white_setup:
        board.grid[point] = WHITE
    steps = []
    for number, (color, point) in enumerate(game.moves, start=1):
        before = board.grid.copy()
        try:
            board.play(point, color)
        except ValueError as error:
            raise ValueError(f"move {number} is not legal: {error}") from None
        board.passes = 0  # some records keep playing after two passes
        captured = [
            (int(r), int(c))
            for r, c in zip(*((before != 0) & (board.grid == 0)).nonzero(), strict=True)
        ]
        steps.append(Step(color, point, captured))
    return steps


def _komi(value: str) -> float | None:
    try:
        komi = float(value)
    except ValueError:
        return None
    if not -30 <= komi <= 30:
        return None
    return komi * 2 if komi % 1 in (0.25, 0.75) else komi
