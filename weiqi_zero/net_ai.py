"""Turn a trained network into a player the server can use.

An "AI" in this project is just a function: Board in, move out.
"""

from __future__ import annotations

import os
from collections.abc import Callable, Mapping
from pathlib import Path

from weiqi_zero.engine.board import Board
from weiqi_zero.net import PolicyValueNet
from weiqi_zero.puct import Move, net_evaluator, puct_move
from weiqi_zero.train import load_checkpoint

# Search steps per move for each board size. Bigger boards cost more per step.
DEFAULT_SIMULATIONS = {9: 200, 13: 100, 19: 50}


def net_ai(
    net: PolicyValueNet,
    simulations: Mapping[int, int] | None = None,
    komi: float = 7.5,
) -> Callable[[Board], Move]:
    """Build a player that searches with `net` (no noise, most visited move wins)."""
    table = {**DEFAULT_SIMULATIONS, **(simulations or {})}
    evaluator = net_evaluator(net)

    def ai(board: Board) -> Move:
        return puct_move(evaluator, board, table.get(board.size, 50), komi=komi)

    return ai


def ai_from_env(
    env: Mapping[str, str] | None = None, simulations: Mapping[int, int] | None = None
) -> Callable[[Board], Move] | None:
    """Load the network named by WEIQI_CHECKPOINT, or return None if it is not set.

    Raises FileNotFoundError if the variable names a file that does not exist,
    so a typo stops the server instead of silently playing with the old AI.
    """
    env = os.environ if env is None else env
    path = env.get("WEIQI_CHECKPOINT")
    if not path:
        return None
    if not Path(path).exists():
        raise FileNotFoundError(f"WEIQI_CHECKPOINT points to a missing file: {path}")
    return net_ai(load_checkpoint(path), simulations)
