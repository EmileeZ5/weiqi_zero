"""The puzzles, and how an answer is judged. Black always plays first.

Two kinds. "capture": take the marked stone within a set number of moves.
"kill": a life-and-death problem, where the marked White group must die however
White replies. Answers are worked out by a solver, never written down by hand.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date
from functools import cache
from pathlib import Path

from weiqi_zero.engine.board import BLACK, EMPTY, PASS, WHITE, Board, Point
from weiqi_zero.tsumego import Problem, bit, point_of

# The longest life-and-death fight searched, counting both players' moves.
DEPTH = 15


def _play(board: Board, point: Point | None, color: int) -> Board | None:
    """A copy of the board after the move, or None if the move is illegal."""
    after = board.copy()
    try:
        after.play(point, color)
    except ValueError:
        return None
    return after


def _attacks(board: Board, target: Point) -> list[Point]:
    """Moves worth trying for Black: on or beside the target's liberties."""
    libs = board.liberties(board.get_group(target))
    near = {n for lib in libs for n in board.neighbors(lib) if board[n] == EMPTY}
    return sorted(libs) + sorted(near - libs)


def _defences(board: Board, target: Point) -> list[Point | None]:
    """Moves worth trying for White: run, capture an attacker in atari, or pass."""
    group = board.get_group(target)
    moves = sorted(board.liberties(group))
    for stone in group:
        for n in board.neighbors(stone):
            if board[n] == BLACK:
                libs = board.liberties(board.get_group(n))
                if len(libs) == 1:
                    moves += [p for p in libs if p not in moves]
    return [*moves, PASS]


def correct_moves(board: Board, target: Point, moves_left: int) -> list[Point]:
    """Black's moves that still force the capture within `moves_left` moves."""
    if moves_left <= 0:
        return []
    good = []
    for move in _attacks(board, target):
        after = _play(board, move, BLACK)
        if after is None:
            continue
        if after[target] == EMPTY or _escape(after, target, moves_left - 1) is None:
            good.append(move)
    return good


def _escape(board: Board, target: Point, moves_left: int) -> tuple[Point | None, Board] | None:
    """White's reply that gets away, with the board after it; None if there is none."""
    for move in _defences(board, target):
        after = _play(board, move, WHITE)
        if after is not None and not correct_moves(after, target, moves_left):
            return move, after
    return None


def _resist(board: Board, target: Point) -> tuple[Point | None, Board]:
    """When White is lost anyway, still make the most natural move."""
    for move in _defences(board, target):
        after = _play(board, move, WHITE)
        if after is not None:
            return move, after
    raise AssertionError("passing is always legal")


@dataclass(frozen=True)
class Puzzle:
    id: str
    title: str
    level: str
    diagram: str
    target: Point
    moves: int  # how many Black moves it takes
    kind: str = "capture"

    def board(self) -> Board:
        return Board.from_string(self.diagram)


@dataclass
class Attempt:
    status: str  # "start", "continue", "solved", "wrong" or "illegal"
    board: Board
    reply: Point | None = None  # White's latest answer


@cache
def problem(puzzle: Puzzle) -> Problem:
    """One solver per puzzle, so it remembers what it has already worked out."""
    return Problem.from_board(puzzle.board(), puzzle.target)


def _to_board(black: int, white: int) -> Board:
    board = Board(9)
    for row in range(9):
        for col in range(9):
            here = bit((row, col))
            board.grid[row, col] = BLACK if black & here else WHITE if white & here else EMPTY
    return board


def _best_reply(solver: Problem, black: int, white: int, depth: int):
    """White's most stubborn answer: one that escapes, else the slowest death.
    Returns (black, white, point or None, escaped).
    """
    best = (-1, black, white, None)
    for move in solver.moves(black, white):
        after = solver.play(black, white, move, False)
        if after is None:
            continue
        b, w, _ = after
        needed = next((d for d in range(1, depth, 2) if solver.kills(b, w, True, d)), None)
        if needed is None:
            return b, w, point_of(move.bit_length() - 1), True
        if needed > best[0]:
            best = (needed, b, w, point_of(move.bit_length() - 1))
    return best[1], best[2], best[3], False


def _kill_attempt(puzzle: Puzzle, moves: list[Point]) -> Attempt:
    solver = problem(puzzle)
    black, white = solver.black, solver.white
    reply, depth = None, DEPTH
    for move in moves:
        if not all(0 <= n < 9 for n in move):  # off the board: there is no bit for it
            return Attempt("illegal", _to_board(black, white), reply)
        stone = bit(move)
        after = solver.play(black, white, stone, True) if stone & solver.region else None
        if after is None:
            # A point outside White's space changes nothing; anything else is not allowed.
            status = "illegal" if stone & (black | white | solver.region) else "wrong"
            return Attempt(status, _to_board(black, white), reply)
        black, white, _ = after
        if not white & solver.target or not solver.can_still_live(black, white):
            return Attempt("solved", _to_board(black, white))
        black, white, reply, escaped = _best_reply(solver, black, white, depth - 1)
        if escaped:
            return Attempt("wrong", _to_board(black, white), reply)
        depth -= 2
    return Attempt("continue" if moves else "start", _to_board(black, white), reply)


def hint(puzzle: Puzzle, moves: list[Point]) -> Point | None:
    """A right next move after `moves`, or None if the line has gone wrong or ended."""
    state = attempt(puzzle, moves)
    if state.status not in ("start", "continue"):
        return None
    if puzzle.kind == "kill":
        solver = problem(puzzle)
        black = sum(bit((r, c)) for r in range(9) for c in range(9) if state.board[r, c] == BLACK)
        white = sum(bit((r, c)) for r in range(9) for c in range(9) if state.board[r, c] == WHITE)
        good = solver.killing_moves(black, white, DEPTH - 2 * len(moves))
        return point_of(good[0].bit_length() - 1) if good else None
    good = correct_moves(state.board, puzzle.target, puzzle.moves - len(moves))
    return good[0] if good else None


def attempt(puzzle: Puzzle, moves: list[Point]) -> Attempt:
    """Play Black's moves in order, with White answering each one."""
    if puzzle.kind == "kill":
        return _kill_attempt(puzzle, moves)
    board = puzzle.board()
    reply = None
    for played, move in enumerate(moves):
        remaining = puzzle.moves - played
        good = move in correct_moves(board, puzzle.target, remaining)
        after = _play(board, move, BLACK)
        if after is None:
            return Attempt("illegal", board, reply)
        if after[puzzle.target] == EMPTY:
            return Attempt("solved", after)
        if not good:
            escape = _escape(after, puzzle.target, remaining - 1)
            reply, board = escape if escape else _resist(after, puzzle.target)
            return Attempt("wrong", board, reply)
        reply, board = _resist(after, puzzle.target)
    return Attempt("continue" if moves else "start", board, reply)


def daily_puzzle(day: date) -> Puzzle:
    """The same puzzle for everyone on a given day."""
    return PUZZLES[day.toordinal() % len(PUZZLES)]


PUZZLES: list[Puzzle] = [
    Puzzle(
        "first-atari",
        "The last breath",
        "Beginner",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . X . . . .
    . . . X O . . . .
    . . . . X . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (4, 4),
        1,
    ),
    Puzzle(
        "edge-three",
        "Against the edge",
        "Beginner",
        """
    . . X O O O . . .
    . . . X X X . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 4),
        1,
    ),
    Puzzle(
        "corner-pair",
        "Cornered",
        "Beginner",
        """
    O O . . . . . . .
    X X . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 0),
        1,
    ),
    Puzzle(
        "drive-down",
        "Which side?",
        "Intermediate",
        """
    . . . X . . . . .
    . . . X O X . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (1, 4),
        2,
    ),
    Puzzle(
        "cutting-pair",
        "No way out",
        "Intermediate",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . X X . . .
    . . . X O . . . .
    . . . X O . . . .
    . . . . X . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (4, 4),
        2,
    ),
    Puzzle(
        "snapback",
        "The snapback",
        "Intermediate",
        """
    X . . O X . . . .
    O O O X . . . . .
    X X X . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (1, 1),
        2,
    ),
    Puzzle(
        "first-line",
        "Chase to the edge",
        "Intermediate",
        """
    . . . . . . . . .
    . . . X O X . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (1, 4),
        3,
    ),
    Puzzle(
        "net",
        "The net",
        "Intermediate",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . X X . . .
    . . . X O . . . .
    . . . X . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (4, 4),
        3,
    ),
    Puzzle(
        "ladder",
        "The ladder",
        "Intermediate",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . X X .
    . . . . . X O . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (6, 6),
        4,
    ),
    Puzzle(
        "hard-1",
        "Hard 1",
        "Hard",
        """
    X . . X O X . . .
    . . X . O X . . .
    . . O O O X . . .
    O O O X X X . . .
    X X X X . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 4),
        4,
        kind="kill",
    ),
    Puzzle(
        "hard-2",
        "Hard 2",
        "Hard",
        """
    . . X O . X . . .
    . . X O O O . . X
    . . X X X O . X O
    . . . . X O O O O
    . . . . X X X X X
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 3),
        4,
        kind="kill",
    ),
    Puzzle(
        "hard-3",
        "Hard 3",
        "Hard",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    X X X . . . . . .
    O O X X X . . . .
    . O O O X . . . .
    X . . O X . . . .
    . . . O X . . . .
    . X X O X . . . .
    """,
        (8, 3),
        4,
        kind="kill",
    ),
    Puzzle(
        "expert-1",
        "Expert 1",
        "Expert",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . X X X X
    . . . X X X O O O
    . . . X O O O X X
    . . . X O . . . .
    . . . X O . . . .
    """,
        (8, 4),
        5,
        kind="kill",
    ),
    Puzzle(
        "expert-2",
        "Expert 2",
        "Expert",
        """
    . . . . O X . . .
    . . . . O X . . .
    X X O O O X . . .
    O O O X X X . . .
    X X X X . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (3, 0),
        5,
        kind="kill",
    ),
    Puzzle(
        "expert-3",
        "Expert 3",
        "Expert",
        """
    . . . . X O O X .
    . . . . X O . X .
    . . . . X O . . .
    . . . . X O O . .
    . . . . X X O O O
    . . . . . X X X X
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (4, 8),
        5,
        kind="kill",
    ),
    Puzzle(
        "expert-4",
        "Expert 4",
        "Expert",
        """
    . X . O X . . . .
    . . . O X . . . .
    . X . O X . . . .
    . O O O X . . . .
    O O X X X . . . .
    X X X . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 3),
        6,
        kind="kill",
    ),
    Puzzle(
        "expert-5",
        "Expert 5",
        "Expert",
        """
    . . . X O O . . .
    . . . X O . X X .
    . . . X O O O . .
    . . . X X X O O .
    . . . . . X X O O
    . . . . . . X X X
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 5),
        6,
        kind="kill",
    ),
    Puzzle(
        "master-1",
        "Master 1",
        "Master",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    X X X X X . . . .
    O O O O X X . . .
    . . . O O X . . .
    . . X . O X . . .
    . . . O O X . . .
    """,
        (8, 3),
        7,
        kind="kill",
    ),
    Puzzle(
        "master-2",
        "Master 2",
        "Master",
        """
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . X X X X
    . . . . X X O O O
    . . . . X O O . O
    . . . . X O . X .
    . . . . X O . . .
    . . . . X O . . .
    """,
        (8, 5),
        7,
        kind="kill",
    ),
    Puzzle(
        "master-3",
        "Master 3",
        "Master",
        """
    O . . O O X . . .
    . . . O O X . . .
    . . O O O X . . .
    O O O X X X . . .
    X X X X . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 0),
        8,
        kind="kill",
    ),
    Puzzle(
        "master-4",
        "Master 4",
        "Master",
        """
    . . . X O O . . O
    . . . X O O . . .
    . . . X X O O . .
    . . . . X X O O O
    . . . . . X X X X
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    . . . . . . . . .
    """,
        (0, 8),
        8,
        kind="kill",
    ),
]


# Many more life-and-death problems, found and checked by the solver.
LIBRARY_FILE = Path(__file__).parent / "data" / "puzzles.json"


def load_puzzles(path: Path = LIBRARY_FILE) -> list[Puzzle]:
    if not path.exists():
        return []
    return [
        Puzzle(
            row["id"], row["title"], row["level"], "\n".join(row["rows"]),
            tuple(row["target"]), row["moves"], kind="kill",
        )
        for row in json.loads(path.read_text())
    ]


# The ones written out above, then the library.
CORE = list(PUZZLES)
PUZZLES += load_puzzles()
