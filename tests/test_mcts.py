"""Tests for Monte Carlo tree search."""

import random

import pytest

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.mcts import mcts_move


def test_returns_a_legal_move():
    b = Board.from_string(
        """
        . . . . .
        . X O . .
        . . X . .
        . O . . .
        . . . . .
        """
    )
    move = mcts_move(b, simulations=50, rng=random.Random(0))
    assert move in b.legal_moves()


def test_does_not_change_the_board_it_is_given():
    b = Board(5)
    before = b.grid.copy()
    mcts_move(b, simulations=30, rng=random.Random(0))
    assert (b.grid == before).all()
    assert b.to_play == BLACK
    assert b.passes == 0


def test_same_seed_gives_same_move():
    b = Board(5)
    first = mcts_move(b, simulations=40, rng=random.Random(7))
    second = mcts_move(b, simulations=40, rng=random.Random(7))
    assert first == second


def test_game_over_raises():
    b = Board(3)
    b.play(PASS, BLACK)
    b.play(PASS, WHITE)
    with pytest.raises(ValueError):
        mcts_move(b)


def test_needs_at_least_one_simulation():
    with pytest.raises(ValueError):
        mcts_move(Board(3), simulations=0)


def test_works_on_larger_boards():
    move = mcts_move(Board(13), simulations=5, rng=random.Random(0))
    assert move in Board(13).legal_moves()


def test_takes_a_free_capture():
    # White's stone at (1, 1) has one liberty, (1, 2). Black capturing there
    # wins the game (with a small komi), so search should find it.
    b = Board.from_string(
        """
        . X .
        X O .
        . X .
        """
    )
    move = mcts_move(b, simulations=300, komi=0.5, rng=random.Random(1))
    assert move == (1, 2)
