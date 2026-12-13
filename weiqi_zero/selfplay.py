"""Self-play: the engine plays against itself to produce training data.

Every position in a game becomes one training example:
  planes: the position, encoded for the network
  policy: how often the search visited each move (what the net should learn to predict)
  value:  +1 if the player to move in that position went on to win, else -1
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from weiqi_zero.engine.board import Board
from weiqi_zero.net import encode, move_to_index
from weiqi_zero.puct import Evaluator, puct_search


@dataclass
class Example:
    """One training example from a self-play game."""

    planes: np.ndarray  # (3, size, size), float32
    policy: np.ndarray  # (size * size + 1,), sums to 1
    value: float  # +1 or -1, for the player to move


def play_game(
    evaluator: Evaluator,
    size: int = 9,
    simulations: int = 100,
    komi: float = 7.5,
    temperature_moves: int = 10,
    dirichlet_alpha: float = 0.3,
    max_moves: int | None = None,
    rng: np.random.Generator | None = None,
) -> list[Example]:
    """Play one game against itself and return its training examples.

    The first `temperature_moves` moves are chosen at random in proportion to
    their visit counts (so games differ); after that the most visited move is
    played. The game ends after two passes or after `max_moves` (default
    2 * size * size, since an untrained net may never pass), and is then scored.
    """
    rng = rng or np.random.default_rng()
    max_moves = max_moves if max_moves is not None else 2 * size * size
    board = Board(size)
    history: list[tuple[np.ndarray, np.ndarray, int]] = []  # planes, policy, player

    for turn in range(max_moves):
        if board.is_over():
            break
        visits = puct_search(
            evaluator,
            board,
            simulations,
            komi=komi,
            dirichlet_alpha=dirichlet_alpha,
            rng=rng,
        )
        policy = np.zeros(size * size + 1, dtype=np.float32)
        for move, count in visits.items():
            policy[move_to_index(move, size)] = count
        policy /= policy.sum()
        history.append((encode(board), policy, board.to_play))

        moves = list(visits)
        counts = np.array([visits[m] for m in moves], dtype=np.float64)
        if turn < temperature_moves:
            chosen = moves[rng.choice(len(moves), p=counts / counts.sum())]
        else:
            chosen = moves[int(counts.argmax())]
        board.play(chosen, board.to_play)

    winner = board.winner(komi)
    return [
        Example(planes, policy, 1.0 if player == winner else -1.0)
        for planes, policy, player in history
    ]
