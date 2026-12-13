"""A policy/value neural network that works for any board size.

The network is fully convolutional: it never hard-codes the board size, so the
same weights can be trained on 9x9 and later used on 13x13 or 19x19.
"""

import numpy as np
import torch
from torch import nn

from weiqi_zero.engine.board import BLACK, PASS, Board, Point

INPUT_PLANES = 3


def encode(board: Board) -> np.ndarray:
    """Turn a board into network input, from the point of view of the player to move.

    Returns a float32 array of shape (3, size, size):
      plane 0: 1 where the player to move has a stone
      plane 1: 1 where the opponent has a stone
      plane 2: all 1s if Black is to move, all 0s if White is
    """
    me = board.to_play
    planes = np.zeros((INPUT_PLANES, board.size, board.size), dtype=np.float32)
    planes[0] = board.grid == me
    planes[1] = board.grid == -me
    planes[2] = 1.0 if me == BLACK else 0.0
    return planes


def move_to_index(move: Point | None, size: int) -> int:
    """Position of a move in the policy output: points row by row, PASS last."""
    if move is PASS:
        return size * size
    row, col = move
    return row * size + col


class ResidualBlock(nn.Module):
    """Two 3x3 convolutions with a shortcut that adds the input back in."""

    def __init__(self, channels: int):
        super().__init__()
        self.conv1 = nn.Conv2d(channels, channels, 3, padding=1, bias=False)
        self.norm1 = nn.BatchNorm2d(channels)
        self.conv2 = nn.Conv2d(channels, channels, 3, padding=1, bias=False)
        self.norm2 = nn.BatchNorm2d(channels)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out = torch.relu(self.norm1(self.conv1(x)))
        out = self.norm2(self.conv2(out))
        return torch.relu(out + x)


class PolicyValueNet(nn.Module):
    """Board planes in; move scores (policy) and a position score (value) out."""

    def __init__(self, channels: int = 64, blocks: int = 4):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(INPUT_PLANES, channels, 3, padding=1, bias=False),
            nn.BatchNorm2d(channels),
            nn.ReLU(),
        )
        self.body = nn.Sequential(*[ResidualBlock(channels) for _ in range(blocks)])
        # Policy: one score per point from a 1x1 convolution, plus a pass score
        # computed from the whole-board average (so it needs no fixed size).
        self.policy_point = nn.Conv2d(channels, 1, 1)
        self.policy_pass = nn.Linear(channels, 1)
        # Value: average the whole board, then squash to (-1, 1).
        self.value_head = nn.Sequential(
            nn.Linear(channels, channels), nn.ReLU(), nn.Linear(channels, 1), nn.Tanh()
        )

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        features = self.body(self.stem(x))
        pooled = features.mean(dim=(2, 3))
        point_scores = self.policy_point(features).flatten(1)
        pass_score = self.policy_pass(pooled)
        policy = torch.cat([point_scores, pass_score], dim=1)
        value = self.value_head(pooled).squeeze(1)
        return policy, value


@torch.no_grad()
def predict(net: PolicyValueNet, board: Board) -> tuple[dict[Point | None, float], float]:
    """Ask the network about one position.

    Returns (priors, value). `priors` maps each legal move to a probability
    (they sum to 1); `value` is in [-1, 1], positive meaning good for the
    player to move. The board is not changed.
    """
    net.eval()
    x = torch.from_numpy(encode(board)).unsqueeze(0)
    logits, value = net(x)
    moves = board.legal_moves()
    if not moves:
        return {}, float(value[0])
    indices = [move_to_index(m, board.size) for m in moves]
    probs = torch.softmax(logits[0, indices], dim=0)
    return dict(zip(moves, probs.tolist(), strict=True)), float(value[0])
