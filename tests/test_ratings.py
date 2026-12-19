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


def test_parse_a_single_number_applies_to_every_size():
    from weiqi_zero.server.ratings import parse_ai_ratings

    assert parse_ai_ratings("1300") == {9: 1300.0, 13: 1300.0, 19: 1300.0}


def test_parse_per_size_ratings_keeps_the_default_for_missing_sizes():
    from weiqi_zero.server.ratings import AI_RATING, parse_ai_ratings

    assert parse_ai_ratings("9=1400, 19=1100") == {9: 1400.0, 13: AI_RATING, 19: 1100.0}


def test_parse_empty_gives_defaults():
    from weiqi_zero.server.ratings import AI_RATING, parse_ai_ratings

    assert parse_ai_ratings("") == {9: AI_RATING, 13: AI_RATING, 19: AI_RATING}


@pytest.mark.parametrize("text", ["abc", "9=x", "7=1200", "9="])
def test_parse_rejects_bad_text(text):
    from weiqi_zero.server.ratings import parse_ai_ratings

    with pytest.raises(ValueError):
        parse_ai_ratings(text)


def test_elo_difference_is_zero_at_fifty_percent_and_grows_with_win_rate():
    from weiqi_zero.server.ratings import elo_difference

    assert elo_difference(0.5) == pytest.approx(0.0)
    assert elo_difference(0.75) == pytest.approx(190.8, abs=0.5)
    assert elo_difference(0.25) == pytest.approx(-190.8, abs=0.5)


def test_elo_difference_stays_finite_for_perfect_scores():
    from weiqi_zero.server.ratings import elo_difference

    assert -1000 < elo_difference(0.0) < elo_difference(1.0) < 1000


# ------------------------------------------------------------ login limiter


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def make_limiter(clock, max_failures=3, window=60.0):
    from weiqi_zero.server.security import LoginLimiter

    return LoginLimiter(max_failures=max_failures, window=window, clock=clock)


def test_limiter_allows_attempts_until_the_limit():
    clock = FakeClock()
    limiter = make_limiter(clock)
    for _ in range(2):
        limiter.record_failure("k")
    assert limiter.retry_after("k") == 0
    limiter.record_failure("k")
    assert limiter.retry_after("k") > 0


def test_limiter_unblocks_after_the_window():
    clock = FakeClock()
    limiter = make_limiter(clock, window=60)
    for _ in range(3):
        limiter.record_failure("k")
    assert 0 < limiter.retry_after("k") <= 60
    clock.now += 61
    assert limiter.retry_after("k") == 0


def test_limiter_keys_are_independent_and_success_resets():
    clock = FakeClock()
    limiter = make_limiter(clock)
    for _ in range(3):
        limiter.record_failure("a")
    assert limiter.retry_after("b") == 0
    limiter.reset("a")
    assert limiter.retry_after("a") == 0
