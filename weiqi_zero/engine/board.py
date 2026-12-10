"""Go board: stones, groups, liberties and captures.

Points are (row, col) tuples, with (0, 0) in the top left corner.
"""

from __future__ import annotations

import numpy as np

EMPTY, BLACK, WHITE = 0, 1, -1
Point = tuple[int, int]
PASS = None  # play(PASS, color) passes instead of placing a stone

_SYMBOLS = {".": EMPTY, "X": BLACK, "O": WHITE}


class Board:
    def __init__(self, size: int = 9) -> None:
        self.size = size
        self.grid = np.zeros((size, size), dtype=np.int8)
        # The position before the most recent legal move (None at the start).
        # Used for the ko rule: a move may not recreate this position.
        self.previous: np.ndarray | None = None
        # How many passes in a row have just been played. Two ends the game.
        self.passes = 0

    # ------------------------------------------------------------------
    # Helpers 
    # ------------------------------------------------------------------

    @classmethod
    def from_string(cls, diagram: str) -> Board:
        """Build a board from a text diagram. X = black, O = white, . = empty.

        Spaces are ignored, so both "X O ." and "XO." work. Handy for tests.
        """
        lines = [line.replace(" ", "") for line in diagram.strip().splitlines() if line.strip()]
        size = len(lines)
        if any(len(line) != size for line in lines):
            raise ValueError("diagram must be square")
        board = cls(size)
        for r, line in enumerate(lines):
            for c, ch in enumerate(line):
                board.grid[r, c] = _SYMBOLS[ch]
        return board

    def __str__(self) -> str:
        chars = {value: symbol for symbol, value in _SYMBOLS.items()}
        return "\n".join(" ".join(chars[int(v)] for v in row) for row in self.grid)

    def __getitem__(self, point: Point) -> int:
        return int(self.grid[point])

    def on_board(self, point: Point) -> bool:
        r, c = point
        return 0 <= r < self.size and 0 <= c < self.size

    def neighbors(self, point: Point) -> list[Point]:
        """Return the points directly above, below, left and right of `point`
        that are on the board. Corners have 2, edges have 3, the middle has 4.
        """
        r, c = point
        candidates = [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)]
        result = []
        for p in candidates:
            if self.on_board(p):
                result.append(p)
        return result

    def get_group(self, point: Point) -> set[Point]:
        """Return every point in the group containing `point`.

        A group is a set of same colour stones connected up/down/left/right
        (diagonals do NOT connect). Raise ValueError if `point` is empty.

        Hint: flood fill. Keep a stack (or queue) of points to visit and a set
        of points already seen; keep adding same colour neighbors.
        """
        color = self[point]
        if color == EMPTY:
            raise ValueError(f"no stone at {point}")

        stack = [point]
        seen = {point}
        while stack:
            current = stack.pop()
            for n in self.neighbors(current):
                if n not in seen and self[n] == color:
                    seen.add(n)
                    stack.append(n)
        return seen

    def liberties(self, group: set[Point]) -> set[Point]:
        """Return the empty points next to any stone in `group`.

        A liberty shared by two stones in the group counts once, which is
        why this returns a set.
        """
        libs = set()
        for stone in group:
            for n in self.neighbors(stone):
                if self[n] == EMPTY:
                    libs.add(n)
        return libs

    def is_over(self) -> bool:
        """The game is over after two passes in a row."""
        return self.passes >= 2

    def play(self, point: Point | None, color: int) -> int:
        """Place a `color` stone at `point`, remove every opponent group left
        with zero liberties, and return how many stones were captured.

        Pass with `point=PASS` (None): nothing changes on the board, it returns
        0, and two passes in a row end the game. After that, every move raises
        ValueError.

        Raise ValueError if `point` is off the board or already occupied, or if
        the move is suicide (your own group ends with zero liberties after
        captures), or if it would recreate the position from before the last
        move (ko). A rejected move leaves the board unchanged.

        Order matters: remove captured opponent stones BEFORE checking your
        own stone's liberties. A move that fills its own last liberty
        but captures something is legal.
        """
        if self.is_over():
            raise ValueError("the game is over")
        if point is PASS:
            self.previous = self.grid.copy()
            self.passes += 1
            return 0
        if not self.on_board(point):
            raise ValueError(f"{point} is off the board")
        if self[point] != EMPTY:
            raise ValueError(f"{point} is already occupied")

        before = self.grid.copy()  # snapshot so we can undo a rejected move
        self.grid[point] = color
        opponent = -color

        captured = 0
        checked = set()
        for n in self.neighbors(point):
            if self[n] != opponent or n in checked:
                continue
            group = self.get_group(n)
            checked |= group
            if not self.liberties(group):
                for stone in group:
                    self.grid[stone] = EMPTY
                captured += len(group)

        if not self.liberties(self.get_group(point)):
            self.grid[:] = before  # undo the stone and any captures
            raise ValueError(f"{point} is suicide")

        if self.previous is not None and (self.grid == self.previous).all():
            self.grid[:] = before  # undo: this would recreate the previous position
            raise ValueError(f"{point} violates the ko rule")

        self.previous = before
        self.passes = 0
        return captured
