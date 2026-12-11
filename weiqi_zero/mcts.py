"""Monte Carlo tree search with random playouts.

Each search repeats four steps:
  1. select:       walk down the tree, choosing children by their UCB score
  2. expand:       add one new child for a move not tried yet
  3. simulate:     play random moves from there until the game ends (or a cap)
  4. backpropagate: add the result to every node on the path back to the root

The move that was visited most often at the root is the answer.
"""

from __future__ import annotations

import math
import random

from weiqi_zero.engine.board import EMPTY, PASS, Board, Point

Move = Point | None


class Node:
    """One position in the search tree."""

    def __init__(self, board: Board, parent: Node | None = None, move: Move = None) -> None:
        self.board = board  # the position after `move` was played
        self.parent = parent
        self.move = move
        self.children: dict[Move, Node] = {}
        self.untried: list[Move] = board.legal_moves()
        self.visits = 0
        self.wins = 0.0
        # The colour that made the move leading here. Wins are counted for it.
        self.mover = -board.to_play

    def best_child(self, c: float) -> Node:
        """Pick the child with the highest UCB score: its win rate, plus a
        bonus for being visited rarely compared to its parent.
        """
        log_n = math.log(self.visits)
        return max(
            self.children.values(),
            key=lambda ch: ch.wins / ch.visits + c * math.sqrt(log_n / ch.visits),
        )


def _fills_own_eye(board: Board, point: Point, color: int) -> bool:
    """True if every neighbour of `point` is already `color`. Random playouts
    skip these moves, otherwise they would never finish.
    """
    return all(board[n] == color for n in board.neighbors(point))


def _play_random_move(board: Board, rng: random.Random) -> None:
    """Play a random legal move that is not an own-eye fill, else pass."""
    color = board.to_play
    empties = [
        (r, c) for r in range(board.size) for c in range(board.size) if board[(r, c)] == EMPTY
    ]
    rng.shuffle(empties)
    for point in empties:
        if _fills_own_eye(board, point, color):
            continue
        try:
            board.play(point, color)
        except ValueError:
            continue  # suicide or ko; a rejected move leaves the board unchanged
        return
    board.play(PASS, color)


def _playout(board: Board, komi: float, rng: random.Random) -> int:
    """Play random moves until the game ends (or a move cap), return the winner.

    The cap keeps playouts short: late-game moves on a crowded board are the
    most expensive, and stopping early and scoring is good enough here.
    """
    board = board.copy()
    for _ in range(2 * board.size * board.size):
        if board.is_over():
            break
        _play_random_move(board, rng)
    return board.winner(komi)


def mcts_move(
    board: Board,
    simulations: int = 200,
    komi: float = 7.5,
    c: float = 1.4,
    rng: random.Random | None = None,
) -> Move:
    """Return the best move for the player to move, or PASS.

    `simulations` is how many times the four steps repeat. The input board is
    not changed. Pass a seeded `rng` for repeatable results.
    """
    if simulations < 1:
        raise ValueError("need at least one simulation")
    if board.is_over():
        raise ValueError("the game is over")
    rng = rng or random.Random()

    root = Node(board.copy())
    for _ in range(simulations):
        node = root

        # 1. select
        while not node.untried and node.children:
            node = node.best_child(c)

        # 2. expand
        if node.untried:
            move = node.untried.pop(rng.randrange(len(node.untried)))
            child_board = node.board.copy()
            child_board.play(move, node.board.to_play)
            child = Node(child_board, node, move)
            node.children[move] = child
            node = child

        # 3. simulate
        winner = _playout(node.board, komi, rng)

        # 4. backpropagate
        current: Node | None = node
        while current is not None:
            current.visits += 1
            if winner == current.mover:
                current.wins += 1
            current = current.parent

    return max(root.children.items(), key=lambda item: item[1].visits)[0]
