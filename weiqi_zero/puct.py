"""Monte Carlo tree search guided by a policy/value network (as in AlphaZero).

Compared with the random-playout search in mcts.py, there are no playouts.
Instead an *evaluator* looks at a position and returns two things:
  priors: how promising each legal move looks (probabilities summing to 1)
  value:  how good the position is for the player to move, from -1 to 1

Each simulation:
  1. select:       walk down the tree, picking the child with the best PUCT score
  2. expand:       at a new position, ask the evaluator for priors and a value
  3. backpropagate: add the value to every node on the path, flipping its sign
                    at each step because the players alternate

The root's visit counts say how good each move is; the most visited is played.
"""

from __future__ import annotations

import math
from collections.abc import Callable

import numpy as np

from weiqi_zero.engine.board import Board, Point
from weiqi_zero.net import PolicyValueNet, predict

Move = Point | None
Evaluator = Callable[[Board], tuple[dict[Move, float], float]]


def net_evaluator(net: PolicyValueNet) -> Evaluator:
    """Wrap a network as an evaluator."""
    return lambda board: predict(net, board)


class PuctNode:
    """One position in the search tree. Its board is built only when first visited."""

    def __init__(self, parent: PuctNode | None, move: Move, prior: float) -> None:
        self.parent = parent
        self.move = move
        self.prior = prior
        self.board: Board | None = None
        self.children: dict[Move, PuctNode] = {}
        self.visits = 0
        # Sum of values, each from the point of view of the player to move here.
        self.value_sum = 0.0

    def q(self) -> float:
        """Average value for the player to move here (0 if never visited)."""
        return self.value_sum / self.visits if self.visits else 0.0

    def best_child(self, c_puct: float) -> PuctNode:
        """Pick the child with the best PUCT score: how good it has been so far
        (seen from the parent's side, hence the minus), plus a bonus that is big
        for moves with a high prior and few visits.
        """
        root_n = math.sqrt(self.visits)
        return max(
            self.children.values(),
            key=lambda ch: -ch.q() + c_puct * ch.prior * root_n / (1 + ch.visits),
        )


def _terminal_value(board: Board, komi: float) -> float:
    """Value for the player to move on a finished game: +1 if they won, else -1."""
    return 1.0 if board.winner(komi) == board.to_play else -1.0


def _expand(node: PuctNode, evaluator: Evaluator, komi: float) -> float:
    """Evaluate a new position and give the node its children. Returns its value."""
    board = node.board
    if board.is_over():
        return _terminal_value(board, komi)
    priors, value = evaluator(board)
    for move, prior in priors.items():
        node.children[move] = PuctNode(node, move, prior)
    return value


def puct_search(
    evaluator: Evaluator,
    board: Board,
    simulations: int = 100,
    komi: float = 7.5,
    c_puct: float = 1.5,
    dirichlet_alpha: float | None = None,
    noise_fraction: float = 0.25,
    rng: np.random.Generator | None = None,
) -> dict[Move, int]:
    """Search and return how many times each root move was visited.

    The input board is not changed. If `dirichlet_alpha` is given, random noise
    is mixed into the root priors so self-play tries different moves (it is
    left off when playing seriously). Pass a seeded `rng` for repeatable results.
    """
    if simulations < 1:
        raise ValueError("need at least one simulation")
    if board.is_over():
        raise ValueError("the game is over")

    root = PuctNode(None, None, 1.0)
    root.board = board.copy()
    _expand(root, evaluator, komi)
    if dirichlet_alpha is not None and root.children:
        rng = rng or np.random.default_rng()
        noise = rng.dirichlet([dirichlet_alpha] * len(root.children))
        for child, n in zip(root.children.values(), noise, strict=True):
            child.prior = (1 - noise_fraction) * child.prior + noise_fraction * n
    root.visits = 1  # the expansion above counts as the first simulation

    for _ in range(simulations - 1):
        # 1. select
        node = root
        while node.children:
            node = node.best_child(c_puct)
            if node.board is None:
                node.board = node.parent.board.copy()
                node.board.play(node.move, node.parent.board.to_play)
                break
        # 2. expand (a node visited before already has children, so only new ones)
        value = _expand(node, evaluator, komi) if not node.children else 0.0

        # 3. backpropagate, flipping the sign at every step up
        current: PuctNode | None = node
        while current is not None:
            current.visits += 1
            current.value_sum += value
            value = -value
            current = current.parent

    return {move: child.visits for move, child in root.children.items() if child.visits}


def puct_move(evaluator: Evaluator, board: Board, simulations: int = 100, **kwargs) -> Move:
    """Return the most visited move after a search. Extra arguments go to puct_search."""
    visits = puct_search(evaluator, board, simulations, **kwargs)
    return max(visits.items(), key=lambda item: item[1])[0]
