"""Explain a move in plain words, from what it does on the board.

Each note is an English sentence with blanks, so the page can translate it.
Nothing here guesses: every note is something that can be checked on the board.
"""

from __future__ import annotations

from pydantic import BaseModel

from weiqi_zero.engine.board import EMPTY, Board, Point


class Note(BaseModel):
    text: str
    vars: dict[str, int] = {}


def _groups(board: Board, points: list[Point], color: int) -> list[set[Point]]:
    """The separate groups of `color` among `points`."""
    found: list[set[Point]] = []
    for point in points:
        if board[point] == color and not any(point in group for group in found):
            found.append(board.get_group(point))
    return found


def explain(board: Board, color: int, point: Point | None, number: int) -> list[Note]:
    """What playing `point` does on `board` (the position before the move)."""
    if point is None:
        return [Note(text="Passes: nothing left seems worth playing.")]
    after = board.copy()
    after.passes = 0
    try:
        captured = after.play(point, color)
    except ValueError:
        return []
    notes = []
    if captured:
        notes.append(Note(text="Captures {n} stones.", vars={"n": captured}))

    near = board.neighbors(point)
    mine = _groups(board, near, color)
    group = after.get_group(point)
    liberties = len(after.liberties(group))

    threatened = [
        g for g in _groups(after, after.neighbors(point), -color) if len(after.liberties(g)) == 1
    ]
    if threatened:
        stones = sum(len(g) for g in threatened)
        notes.append(Note(text="Atari: {n} enemy stones can be captured next.", vars={"n": stones}))
    if liberties > 1 and any(len(board.liberties(g)) == 1 for g in mine):
        notes.append(Note(text="Rescues stones that were about to be captured."))
    if liberties == 1 and not captured:
        notes.append(Note(text="Has only one liberty, so it can be captured straight away."))
    if len(mine) > 1:
        notes.append(Note(text="Connects its own stones into one group."))
    if len(_groups(board, near, -color)) > 1:
        notes.append(Note(text="Pushes in between enemy stones, keeping them apart."))
    if notes:
        return notes

    size = board.size
    row, column = (min(n, size - 1 - n) for n in point)  # distance from the edge
    if number <= size and min(row, column) == 0:
        return [Note(text="A first-line move this early makes very little territory.")]
    if number <= size and max(row, column) <= 3:
        return [Note(text="Takes a corner, the easiest place to make territory.")]
    r, c = point
    around = [
        board[(a, b)]
        for a in range(max(0, r - 2), min(size, r + 3))
        for b in range(max(0, c - 2), min(size, c + 3))
        if board[(a, b)] != EMPTY
    ]
    if not around:
        return [Note(text="Stakes out a new part of the board.")]
    if all(stone == color for stone in around):
        return [Note(text="Strengthens its own area.")]
    if all(stone == -color for stone in around):
        return [Note(text="Invades the opponent’s area.")]
    return [Note(text="Fights where both sides meet.")]
