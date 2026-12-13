"""Tests for the network-guided search (PUCT)."""

import numpy as np
import pytest

from weiqi_zero.engine.board import BLACK, PASS, Board

torch = pytest.importorskip("torch")

from weiqi_zero.net import PolicyValueNet, predict
from weiqi_zero.puct import net_evaluator, puct_move, puct_search


def uniform(board):
    """An evaluator that knows nothing: equal priors, value 0."""
    moves = board.legal_moves()
    return {m: 1 / len(moves) for m in moves}, 0.0


def test_visit_counts_cover_every_simulation_but_the_first():
    # The first simulation only expands the root, so it visits no child.
    visits = puct_search(uniform, Board(5), simulations=30)
    assert sum(visits.values()) == 29


def test_search_only_considers_legal_moves():
    b = Board.from_string(
        """
        . X . . .
        X O X . .
        . X . . .
        . . . . .
        . . . . .
        """
    )
    b.play((4, 4), BLACK)  # now White is to move
    visits = puct_search(uniform, b, simulations=40)
    assert set(visits) <= set(b.legal_moves())


def test_strong_prior_attracts_visits():
    def evaluator(board):
        moves = board.legal_moves()
        priors = {m: 0.001 for m in moves}
        if (2, 2) in priors:
            priors[(2, 2)] = 1.0
        total = sum(priors.values())
        return {m: p / total for m, p in priors.items()}, 0.0

    assert puct_move(evaluator, Board(5), simulations=50) == (2, 2)


def test_good_value_attracts_visits():
    # Black likes having a stone on (0, 0); the evaluator reports that from
    # the point of view of the player to move.
    def evaluator(board):
        priors, _ = uniform(board)
        if board[(0, 0)] == BLACK:
            return priors, 1.0 if board.to_play == BLACK else -1.0
        return priors, 0.0

    assert puct_move(evaluator, Board(5), simulations=150) == (0, 0)


def test_search_does_not_change_the_board():
    b = Board(5)
    b.play((2, 2), BLACK)
    before = b.grid.copy()
    puct_search(uniform, b, simulations=20)
    assert (b.grid == before).all()


def test_noise_changes_nothing_about_the_rules():
    rng = np.random.default_rng(0)
    b = Board(5)
    visits = puct_search(uniform, b, simulations=40, dirichlet_alpha=0.3, rng=rng)
    assert sum(visits.values()) == 39
    assert set(visits) <= set(b.legal_moves())


def test_needs_at_least_one_simulation():
    with pytest.raises(ValueError):
        puct_search(uniform, Board(5), simulations=0)


def test_refuses_a_finished_game():
    b = Board(5)
    b.play(PASS, BLACK)
    b.play(PASS, -BLACK)
    with pytest.raises(ValueError):
        puct_search(uniform, b, simulations=5)


def test_works_with_a_real_network():
    net = PolicyValueNet(channels=8, blocks=1)
    b = Board(5)
    move = puct_move(net_evaluator(net), b, simulations=20)
    assert move in b.legal_moves()


def test_net_evaluator_matches_predict():
    net = PolicyValueNet(channels=8, blocks=1)
    b = Board(5)
    assert net_evaluator(net)(b) == predict(net, b)
