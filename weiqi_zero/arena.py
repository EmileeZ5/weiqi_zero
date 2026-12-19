"""Play two players against each other to measure which is stronger.

A player is a function Board -> move, the same kind the server uses.

Run from the command line, for example (trained network vs plain MCTS):

    python -m weiqi_zero.arena --checkpoint runs/net9.pt --games 10 --mcts-simulations 200
"""

from __future__ import annotations

import argparse
import random
from collections.abc import Callable
from dataclasses import dataclass

from weiqi_zero.engine.board import BLACK, Board
from weiqi_zero.mcts import Move, mcts_move
from weiqi_zero.server.ratings import elo_difference

Player = Callable[[Board], Move]


@dataclass
class MatchResult:
    wins_a: int
    wins_b: int

    @property
    def games(self) -> int:
        return self.wins_a + self.wins_b

    @property
    def win_rate_a(self) -> float:
        return self.wins_a / self.games if self.games else 0.0


def play_one_game(
    black: Player,
    white: Player,
    size: int = 9,
    komi: float = 7.5,
    max_moves: int | None = None,
) -> int:
    """Play one game and return the winning colour (BLACK or WHITE).

    The game ends after two passes, or after `max_moves` (default 3 * size * size)
    and is then scored as it stands.
    """
    max_moves = max_moves if max_moves is not None else 3 * size * size
    board = Board(size)
    for _ in range(max_moves):
        if board.is_over():
            break
        player = black if board.to_play == BLACK else white
        board.play(player(board.copy()), board.to_play)
    return board.winner(komi)


def play_match(
    player_a: Player,
    player_b: Player,
    games: int,
    size: int = 9,
    komi: float = 7.5,
    max_moves: int | None = None,
) -> MatchResult:
    """Play `games` games, swapping colours each game, and count each side's wins."""
    if games < 1:
        raise ValueError("need at least one game")
    wins_a = wins_b = 0
    for i in range(games):
        a_is_black = i % 2 == 0
        black, white = (player_a, player_b) if a_is_black else (player_b, player_a)
        winner = play_one_game(black, white, size, komi, max_moves)
        if (winner == BLACK) == a_is_black:
            wins_a += 1
        else:
            wins_b += 1
    return MatchResult(wins_a, wins_b)


def main() -> None:
    parser = argparse.ArgumentParser(description="Trained network vs plain MCTS.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--size", type=int, default=9)
    parser.add_argument("--games", type=int, default=10)
    parser.add_argument("--net-simulations", type=int, default=100)
    parser.add_argument("--mcts-simulations", type=int, default=200)
    args = parser.parse_args()

    from weiqi_zero.net_ai import net_ai
    from weiqi_zero.train import load_checkpoint

    net = net_ai(load_checkpoint(args.checkpoint), simulations={args.size: args.net_simulations})
    rng = random.Random(0)

    def mcts_player(board: Board) -> Move:
        return mcts_move(board, simulations=args.mcts_simulations, rng=rng)

    result = play_match(net, mcts_player, args.games, args.size)
    print(
        f"network {result.wins_a} - {result.wins_b} plain MCTS "
        f"({result.win_rate_a:.0%} for the network, {result.games} games)"
    )
    print(f"estimated rating gap: {elo_difference(result.win_rate_a):+.0f} Elo (rough)")


if __name__ == "__main__":
    main()
