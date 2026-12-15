"""Tests for self-play game generation and the training loop."""

import itertools

import numpy as np
import pytest

torch = pytest.importorskip("torch")

from weiqi_zero.engine.board import Board
from weiqi_zero.net import PolicyValueNet, encode
from weiqi_zero.puct import net_evaluator
from weiqi_zero.selfplay import Example, play_game
from weiqi_zero.train import load_checkpoint, save_checkpoint, train, train_loop


def uniform(board):
    moves = board.legal_moves()
    return {m: 1 / len(moves) for m in moves}, 0.0


def make_games(n=2, size=5):
    rng = np.random.default_rng(0)
    examples = []
    for _ in range(n):
        examples += play_game(uniform, size, simulations=8, max_moves=12, rng=rng)
    return examples


def test_play_game_returns_examples_with_the_right_shapes():
    examples = make_games(1)
    assert examples
    for ex in examples:
        assert ex.planes.shape == (3, 5, 5)
        assert ex.policy.shape == (26,)
        assert ex.value in (-1.0, 1.0)


def test_policy_targets_are_probabilities():
    for ex in make_games(1):
        assert ex.policy.sum() == pytest.approx(1.0, abs=1e-5)
        assert (ex.policy >= 0).all()


def test_first_example_is_the_empty_board():
    ex = make_games(1)[0]
    assert (ex.planes == encode(Board(5))).all()


def test_values_agree_for_one_player_and_flip_for_the_other():
    examples = make_games(1)
    # Players alternate, so consecutive examples have opposite values,
    # unless the game ended on a move cap (then both still follow one winner).
    for a, b in itertools.pairwise(examples):
        assert a.value == -b.value


def test_game_stops_at_the_move_cap():
    rng = np.random.default_rng(1)
    examples = play_game(uniform, 5, simulations=4, max_moves=6, rng=rng)
    assert len(examples) <= 6


def test_train_lowers_the_loss_on_a_fixed_set():
    examples = make_games(2)
    net = PolicyValueNet(channels=8, blocks=1)
    first = train(net, examples, epochs=1, batch_size=8, lr=0.01)
    later = train(net, examples, epochs=30, batch_size=8, lr=0.01)
    assert later < first


def test_checkpoint_round_trip(tmp_path):
    net = PolicyValueNet(channels=8, blocks=1)
    path = tmp_path / "net.pt"
    save_checkpoint(net, path, channels=8, blocks=1)
    loaded = load_checkpoint(path)
    x = torch.randn(1, 3, 5, 5)
    net.eval()
    loaded.eval()
    with torch.no_grad():
        p1, v1 = net(x)
        p2, v2 = loaded(x)
    assert torch.allclose(p1, p2) and torch.allclose(v1, v2)


def test_train_loop_runs_and_saves(tmp_path):
    path = tmp_path / "net.pt"
    net = train_loop(
        size=5,
        iterations=1,
        games_per_iteration=1,
        simulations=4,
        max_moves=8,
        channels=8,
        blocks=1,
        batch_size=4,
        epochs=1,
        checkpoint=path,
        seed=0,
    )
    assert path.exists()
    assert isinstance(net, PolicyValueNet)
    assert net_evaluator(net)(Board(5))[0]


def test_example_is_a_plain_record():
    ex = Example(np.zeros((3, 5, 5), dtype=np.float32), np.zeros(26, dtype=np.float32), 1.0)
    assert ex.value == 1.0
