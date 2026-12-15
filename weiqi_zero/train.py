"""Train the network from self-play games.

Run from the command line, for example:

    python -m weiqi_zero.train --size 9 --iterations 10 --games 20 --checkpoint net.pt

Each iteration plays some self-play games with the current network, adds their
examples to a replay buffer of recent positions, and trains on that buffer.
"""

from __future__ import annotations

import argparse
import random
from collections import deque
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

from weiqi_zero.net import PolicyValueNet
from weiqi_zero.puct import net_evaluator
from weiqi_zero.selfplay import Example, play_game


def save_checkpoint(net: PolicyValueNet, path: str | Path, channels: int, blocks: int) -> None:
    """Save the weights together with the shape needed to rebuild the network."""
    torch.save(
        {"state": net.state_dict(), "channels": channels, "blocks": blocks}, Path(path)
    )


def load_checkpoint(path: str | Path) -> PolicyValueNet:
    """Rebuild a network from a file written by save_checkpoint."""
    data = torch.load(Path(path), map_location="cpu")
    net = PolicyValueNet(channels=data["channels"], blocks=data["blocks"])
    net.load_state_dict(data["state"])
    return net


def train(
    net: PolicyValueNet,
    examples: list[Example],
    epochs: int = 1,
    batch_size: int = 64,
    lr: float = 0.001,
) -> float:
    """Train the network on the examples and return the average loss of the last epoch.

    Loss = how far the policy is from the search's move probabilities
         + how far the value is from the game result.
    """
    optimizer = torch.optim.Adam(net.parameters(), lr=lr, weight_decay=1e-4)
    planes = torch.from_numpy(np.stack([e.planes for e in examples]))
    policies = torch.from_numpy(np.stack([e.policy for e in examples]))
    values = torch.tensor([e.value for e in examples], dtype=torch.float32)

    net.train()
    average = 0.0
    for _ in range(epochs):
        order = torch.randperm(len(examples))
        total = 0.0
        for start in range(0, len(examples), batch_size):
            idx = order[start : start + batch_size]
            if len(idx) < 2:  # batch norm needs at least two samples
                continue
            logits, value = net(planes[idx])
            policy_loss = -(policies[idx] * F.log_softmax(logits, dim=1)).sum(dim=1).mean()
            value_loss = F.mse_loss(value, values[idx])
            loss = policy_loss + value_loss
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            total += loss.item() * len(idx)
        average = total / len(examples)
    return average


def train_loop(
    size: int = 9,
    iterations: int = 10,
    games_per_iteration: int = 10,
    simulations: int = 100,
    max_moves: int | None = None,
    channels: int = 64,
    blocks: int = 4,
    batch_size: int = 64,
    epochs: int = 2,
    buffer_size: int = 20000,
    checkpoint: str | Path | None = None,
    seed: int | None = None,
) -> PolicyValueNet:
    """Alternate self-play and training. Saves to `checkpoint` after each iteration."""
    if seed is not None:
        torch.manual_seed(seed)
        random.seed(seed)
    rng = np.random.default_rng(seed)
    path = Path(checkpoint) if checkpoint else None
    net = load_checkpoint(path) if path and path.exists() else PolicyValueNet(channels, blocks)
    buffer: deque[Example] = deque(maxlen=buffer_size)

    for iteration in range(1, iterations + 1):
        evaluator = net_evaluator(net)
        for _ in range(games_per_iteration):
            buffer.extend(
                play_game(evaluator, size, simulations, max_moves=max_moves, rng=rng)
            )
        loss = train(net, list(buffer), epochs=epochs, batch_size=batch_size)
        print(f"iteration {iteration}/{iterations}: {len(buffer)} positions, loss {loss:.3f}")
        if path:
            save_checkpoint(net, path, channels, blocks)
    return net


def main() -> None:
    parser = argparse.ArgumentParser(description="Train weiqi_zero by self-play.")
    parser.add_argument("--size", type=int, default=9)
    parser.add_argument("--iterations", type=int, default=10)
    parser.add_argument("--games", type=int, default=10, help="self-play games per iteration")
    parser.add_argument("--simulations", type=int, default=100, help="search steps per move")
    parser.add_argument("--channels", type=int, default=64)
    parser.add_argument("--blocks", type=int, default=4)
    parser.add_argument("--checkpoint", default="net.pt", help="file to save (and resume from)")
    args = parser.parse_args()
    train_loop(
        size=args.size,
        iterations=args.iterations,
        games_per_iteration=args.games,
        simulations=args.simulations,
        channels=args.channels,
        blocks=args.blocks,
        checkpoint=args.checkpoint,
    )


if __name__ == "__main__":
    main()
