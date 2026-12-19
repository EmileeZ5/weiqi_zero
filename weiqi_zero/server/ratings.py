"""Elo ratings.

The AI is treated as an opponent with a fixed rating per board size. 1000 is
only a default, not a measurement. Set the real numbers with WEIQI_AI_RATING
(see parse_ai_ratings); `elo_difference` helps turn match results into them.
"""

from __future__ import annotations

import math

K = 32
AI_RATING = 1000.0
BOARD_SIZES = (9, 13, 19)


def expected_score(rating: float, opponent: float) -> float:
    """Chance (0 to 1) that `rating` beats `opponent`."""
    return 1 / (1 + 10 ** ((opponent - rating) / 400))


def new_rating(rating: float, opponent: float, score: float, k: float = K) -> float:
    """`score` is 1 for a win and 0 for a loss."""
    return rating + k * (score - expected_score(rating, opponent))


def parse_ai_ratings(text: str) -> dict[int, float]:
    """Turn the WEIQI_AI_RATING setting into a rating for every board size.

    "1300" sets all sizes; "9=1400,19=1100" sets those sizes and leaves the
    others at the default. Empty text means all defaults. Bad text raises ValueError.
    """
    ratings = dict.fromkeys(BOARD_SIZES, AI_RATING)
    text = text.strip()
    if not text:
        return ratings
    if "=" not in text:
        return dict.fromkeys(BOARD_SIZES, float(text))
    for part in text.split(","):
        size_text, _, value = part.partition("=")
        size = int(size_text)
        if size not in ratings or not value.strip():
            raise ValueError(f"bad AI rating setting: {part.strip()!r}")
        ratings[size] = float(value)
    return ratings


def elo_difference(win_rate: float) -> float:
    """Rating gap that would produce this win rate (positive: the winner is stronger).

    Perfect scores are nudged inside (0, 1) so the answer stays finite; with few
    games the estimate is rough either way.
    """
    p = min(max(win_rate, 0.01), 0.99)
    return 400 * math.log10(p / (1 - p))
