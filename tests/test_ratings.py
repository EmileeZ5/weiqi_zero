"""Tests for the Elo rating maths and password / token helpers."""

import pytest

from weiqi_zero.server.ratings import expected_score, new_rating
from weiqi_zero.server.security import hash_password, hash_token, new_token, verify_password


def test_equal_ratings_expect_a_coin_flip():
    assert expected_score(1200, 1200) == pytest.approx(0.5)


def test_stronger_player_is_expected_to_score_more():
    assert expected_score(1400, 1200) > 0.5
    assert expected_score(1200, 1400) < 0.5


def test_expected_scores_of_both_sides_add_up_to_one():
    assert expected_score(1300, 1100) + expected_score(1100, 1300) == pytest.approx(1.0)


def test_winning_raises_the_rating_and_losing_lowers_it():
    assert new_rating(1200, 1200, 1.0) > 1200
    assert new_rating(1200, 1200, 0.0) < 1200


def test_beating_a_stronger_opponent_gains_more_than_beating_a_weaker_one():
    gain_vs_strong = new_rating(1200, 1400, 1.0) - 1200
    gain_vs_weak = new_rating(1200, 1000, 1.0) - 1200
    assert gain_vs_strong > gain_vs_weak


def test_even_game_moves_the_rating_by_half_k():
    assert new_rating(1200, 1200, 1.0, k=32) == pytest.approx(1216)


def test_password_hash_is_not_the_password_and_verifies():
    hashed = hash_password("correct horse battery")
    assert "correct horse" not in hashed
    assert verify_password("correct horse battery", hashed)
    assert not verify_password("wrong password", hashed)


def test_verify_password_survives_a_garbage_hash():
    assert not verify_password("anything", "not-a-real-hash")


def test_tokens_are_random_and_hashing_is_stable():
    assert new_token() != new_token()
    assert hash_token("abc") == hash_token("abc")
    assert hash_token("abc") != hash_token("abd")
