"""Tests for the arena that plays two players against each other."""

import pytest

from weiqi_zero.arena import MatchResult, play_match, play_one_game
from weiqi_zero.engine.board import BLACK, PASS, WHITE


def always_pass(board):
    return PASS


def first_point(board):
    for move in board.legal_moves():
        if move is not PASS:
            return move
    return PASS


def test_one_game_returns_a_winner_colour():
    assert play_one_game(first_point, always_pass, size=5) in (BLACK, WHITE)


def test_game_ends_at_the_move_cap():
    # Neither player ever passes, so only the cap can stop it.
    winner = play_one_game(first_point, first_point, size=5, max_moves=10)
    assert winner in (BLACK, WHITE)


def test_match_counts_games_and_wins():
    result = play_match(first_point, always_pass, games=4, size=5)
    assert isinstance(result, MatchResult)
    assert result.games == 4
    assert result.wins_a + result.wins_b == 4


def test_colours_alternate_so_neither_side_gets_a_free_edge():
    # first_point vs itself: whoever has Black wins or loses the same way each
    # time, so over an even number of games with swapped colours it is a draw.
    result = play_match(first_point, first_point, games=2, size=5)
    assert result.wins_a == 1 and result.wins_b == 1


def test_win_rate():
    assert MatchResult(wins_a=3, wins_b=1).win_rate_a == 0.75


def test_match_needs_at_least_one_game():
    with pytest.raises(ValueError):
        play_match(first_point, always_pass, games=0, size=5)
