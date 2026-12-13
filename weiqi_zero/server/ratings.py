"""Elo ratings.

The AI is treated as an opponent with a fixed rating. 1000 is a placeholder,
not a measurement: it should be calibrated once the engine can be tested
against known opponents.
"""

from __future__ import annotations

K = 32
AI_RATING = 1000.0


def expected_score(rating: float, opponent: float) -> float:
    """Chance (0 to 1) that `rating` beats `opponent`."""
    return 1 / (1 + 10 ** ((opponent - rating) / 400))


def new_rating(rating: float, opponent: float, score: float, k: float = K) -> float:
    """`score` is 1 for a win and 0 for a loss."""
    return rating + k * (score - expected_score(rating, opponent))
