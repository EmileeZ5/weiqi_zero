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


def count(board: Board, moves: list, rules: str) -> Count:
    owners = territory_map(board)
    taken = captures(board.size, moves)

    def side(color: int) -> Side:
        stones = int((board.grid == color).sum())
        territory = sum(row.count(color) for row in owners)
        total = territory + (taken[color] if rules == "japanese" else stones)
        return Side(stones, territory, taken[color], total)

    return Count(side(BLACK), side(WHITE), KOMI[rules], owners)
