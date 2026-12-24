"""A solver for life-and-death problems ("kill the White group").

The positions are enclosed: White lives inside a wall that Black surrounds, and
Black's outer wall can never be captured. That keeps the search small enough to
try every line. Boards are stored as bit masks (one bit per point) for speed.

A kill must be clean: White may retake a ko at once, Black may not. So any line
that depends on winning a ko counts as White surviving.
"""

from __future__ import annotations

from weiqi_zero.engine.board import BLACK, WHITE, Board, Point

SIZE = 9
_ALL = (1 << SIZE * SIZE) - 1
_NOT_FIRST = sum(1 << i for i in range(SIZE * SIZE) if i % SIZE != 0)
_NOT_LAST = sum(1 << i for i in range(SIZE * SIZE) if i % SIZE != SIZE - 1)
PASS = -1


def bit(point: Point) -> int:
    return 1 << (point[0] * SIZE + point[1])


def point_of(index: int) -> Point:
    return divmod(index, SIZE)


def _around(mask: int) -> int:
    """The points next to any point in `mask`."""
    return (
        ((mask & _NOT_LAST) << 1) | ((mask & _NOT_FIRST) >> 1) | (mask << SIZE) | (mask >> SIZE)
    ) & _ALL


def _group(seed: int, stones: int) -> int:
    group = seed
    while True:
        grown = (group | _around(group)) & stones
        if grown == group:
            return group
        group = grown


def _split(mask: int) -> list[int]:
    """Break a mask into its connected pieces."""
    pieces = []
    while mask:
        piece = _group(mask & -mask, mask)
        pieces.append(piece)
        mask &= ~piece
    return pieces


def _bits(mask: int):
    while mask:
        low = mask & -mask
        yield low
        mask ^= low


def alive_forever(white: int, black: int) -> int:
    """Benson's test: the White stones that can never be captured."""
    chains = _split(white)
    regions = _split(_ALL & ~white)
    while True:
        kept = []
        for chain in chains:
            libs = _around(chain)
            eyes = sum(
                1 for region in regions if region & libs and not (region & ~black) & ~libs
            )
            if eyes >= 2:
                kept.append(chain)
        safe = 0
        for chain in kept:
            safe |= chain
        inside = [r for r in regions if not _around(r) & white & ~safe]
        if len(kept) == len(chains) and len(inside) == len(regions):
            return safe
        chains, regions = kept, inside


class Problem:
    """One enclosed position. `wall` is Black's uncapturable outer wall."""

    def __init__(self, black: int, white: int, wall: int, region: int, target: int):
        self.black, self.white, self.wall = black, white, wall
        self.region, self.target = region, target
        self._memo: dict = {}
        self._lives: dict = {}
        self.nodes = 0

    @classmethod
    def from_board(cls, board: Board, target: Point) -> Problem:
        black = sum(bit((r, c)) for r in range(SIZE) for c in range(SIZE) if board[r, c] == BLACK)
        white = sum(bit((r, c)) for r in range(SIZE) for c in range(SIZE) if board[r, c] == WHITE)
        outer = max(_split(black), key=int.bit_count)
        space = _group(bit(target), _ALL & ~outer)
        return cls(black, white, outer, space, bit(target))

    def play(self, black: int, white: int, move: int, black_to_play: bool):
        """(black, white, captured) after a move, or None if it is not allowed."""
        if move & (black | white):
            return None
        own, other = (black | move, white) if black_to_play else (white | move, black)
        safe = self.wall if not black_to_play else 0
        captured = 0
        near = _around(move) & other
        while near:
            group = _group(near & -near, other)
            near &= ~group
            if not group & safe and not _around(group) & ~(own | other):
                captured |= group
        other &= ~captured
        mine = _group(move, own)
        if not (black_to_play and mine & self.wall) and not _around(mine) & ~(own | other):
            return None  # suicide
        return (own, other, captured) if black_to_play else (other, own, captured)

    def moves(self, black: int, white: int) -> list[int]:
        return list(_bits(self.region & ~(black | white)))

    def kills(self, black, white, black_to_play, depth, ko=0) -> bool:
        """Can Black capture the target within `depth` more moves (by either side)?"""
        if depth <= 0:
            return False
        key = (black, white, black_to_play, depth, ko)
        known = self._memo.get(key)
        if known is not None:
            return known
        self.nodes += 1
        if black_to_play:
            result = False
            for move in self.moves(black, white):
                if move == ko:
                    continue
                after = self.play(black, white, move, True)
                if after is None:
                    continue
                b, w, captured = after
                if not w & self.target or self.kills(b, w, False, depth - 1):
                    result = True
                    break
        elif alive_forever(white, black) & self.target:
            result = False
        else:
            result = True
            for move in self.moves(black, white):
                after = self.play(black, white, move, False)
                if after is None:
                    continue
                b, w, captured = after
                # A single stone captured by a single stone in atari makes a ko.
                retake = 0
                if captured and not captured & (captured - 1):
                    mine = _group(move, w)
                    if mine == move and _around(move) & ~(b | w) == captured:
                        retake = captured
                if not self.kills(b, w, True, depth - 1, ko=retake):
                    result = False
                    break
            # White may also pass.
            if result and not self.kills(black, white, True, depth - 1):
                result = False
        self._memo[key] = result
        return result

    def can_still_live(self, black: int, white: int) -> bool:
        """Could White make two eyes if Black stopped playing?"""
        key = (black, white)
        if key not in self._lives:
            self._lives[key] = bool(alive_forever(white, black) & self.target)
            if not self._lives[key]:
                for move in self.moves(black, white):
                    after = self.play(black, white, move, False)
                    if after and self.can_still_live(after[0], after[1]):
                        self._lives[key] = True
                        break
        return self._lives[key]

    def killing_moves(self, black: int, white: int, depth: int) -> list[int]:
        good = []
        for move in self.moves(black, white):
            after = self.play(black, white, move, True)
            if after is None:
                continue
            b, w, _ = after
            if not w & self.target or self.kills(b, w, False, depth - 1):
                good.append(move)
        return good
