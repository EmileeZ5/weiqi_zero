"""Counting a finished (or unfinished) game, the Chinese or the Japanese way.

Chinese counting is area: your stones plus the empty points only you surround.
Japanese counting is territory: the empty points you surround plus the stones
you captured. Neither version here detects dead stones, so capture them before
passing.
"""

from __future__ import annotations

from dataclasses import dataclass

from weiqi_zero.engine.board import BLACK, EMPTY, PASS, WHITE, Board

KOMI = {"chinese": 7.5, "japanese": 6.5}


@dataclass
class Side:
    stones: int
    territory: int
    captures: int
    total: int


@dataclass
class Count:
    black: Side
    white: Side
    komi: float
    territory: list[list[int]]  # who surrounds each empty point: 1, -1 or 0

    def winner(self) -> int:
        return BLACK if self.black.total > self.white.total + self.komi else WHITE


def territory_map(board: Board) -> list[list[int]]:
    """For each empty point, the only colour its region touches (0 if both or none)."""
    owners = [[0] * board.size for _ in range(board.size)]
    seen: set = set()
    for r in range(board.size):
        for c in range(board.size):
            if board[(r, c)] != EMPTY or (r, c) in seen:
                continue
            region, borders = board._empty_region((r, c))
            seen |= region
            if len(borders) == 1:
                owner = int(next(iter(borders)))
                for row, col in region:
                    owners[row][col] = owner
    return owners


def influence_map(board: Board, dilations: int = 5, erosions: int = 10) -> list[list[int]]:
    """Estimate who controls each empty point while the game is still going.

    Bouzy's algorithm: every stone's influence spreads outwards (dilation), then
    the thin edges are worn away (erosion), leaving the areas a side really holds.
    """
    size = board.size
    near = [
        [
            (r + a, c + b)
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))
            if 0 <= r + a < size and 0 <= c + b < size
        ]
        for r in range(size)
        for c in range(size)
    ]
    values = [64 * int(board[(r, c)]) for r in range(size) for c in range(size)]
    index = [[r * size + c for r, c in points] for points in near]

    for _ in range(dilations):
        grown = list(values)
        for i, value in enumerate(values):
            around = [values[j] for j in index[i]]
            if value >= 0 and not any(v < 0 for v in around):
                grown[i] += sum(v > 0 for v in around)
            if value <= 0 and not any(v > 0 for v in around):
                grown[i] -= sum(v < 0 for v in around)
        values = grown
    for _ in range(erosions):
        worn = list(values)
        for i, value in enumerate(values):
            if value > 0:
                worn[i] = max(0, value - sum(values[j] <= 0 for j in index[i]))
            elif value < 0:
                worn[i] = min(0, value + sum(values[j] >= 0 for j in index[i]))
        values = worn

    owners = [[0] * size for _ in range(size)]
    for i, value in enumerate(values):
        r, c = divmod(i, size)
        if board[(r, c)] == EMPTY and value:
            owners[r][c] = BLACK if value > 0 else WHITE
    return owners


def captures(size: int, moves: list) -> dict[int, int]:
    """How many stones each colour has taken, from the list of moves."""
    board = Board(size)
    taken = {BLACK: 0, WHITE: 0}
    color = BLACK
    for move in moves:
        before = int((board.grid == -color).sum())
        board.play(PASS if move is None else (move[0], move[1]), color)
        taken[color] += before - int((board.grid == -color).sum())
        color = -color
    return taken


def count(
    board: Board, moves: list, rules: str, komi: float | None = None, estimate: bool = False
) -> Count:
    """`estimate` counts the areas each side holds now, for a game still going."""
    owners = influence_map(board) if estimate else territory_map(board)
    taken = captures(board.size, moves)

    def side(color: int) -> Side:
        stones = int((board.grid == color).sum())
        territory = sum(row.count(color) for row in owners)
        total = territory + (taken[color] if rules == "japanese" else stones)
        return Side(stones, territory, taken[color], total)

    return Count(side(BLACK), side(WHITE), KOMI[rules] if komi is None else komi, owners)
