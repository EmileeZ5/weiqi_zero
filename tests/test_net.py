"""Tests for the board encoding and the policy/value network."""

import pytest

torch = pytest.importorskip("torch")

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.net import (
    PolicyValueNet,
    encode,
    move_to_index,
    predict,
)


def small_board():
    return Board.from_string(
        """
        . . . . .
        . X O . .
        . . X . .
        . O . . .
        . . . . .
        """
    )


def test_encode_has_three_planes_of_board_size():
    assert encode(small_board()).shape == (3, 5, 5)


def test_encode_puts_own_stones_first_when_black_to_play():
    b = small_board()
    planes = encode(b)
    assert b.to_play == BLACK
    assert planes[0][1][1] == 1.0  # black stone is "own"
    assert planes[1][1][2] == 1.0  # white stone is "opponent"
    assert planes[0].sum() == 2 and planes[1].sum() == 2


def test_encode_swaps_planes_for_white_to_play():
    b = small_board()
    b.play(PASS, BLACK)
    assert b.to_play == WHITE
    planes = encode(b)
    assert planes[0][1][2] == 1.0  # white stone is now "own"
    assert planes[1][1][1] == 1.0  # black stone is now "opponent"


def test_encode_colour_plane_tells_who_moves():
    b = small_board()
    assert encode(b)[2].min() == 1.0
    b.play(PASS, BLACK)
    assert encode(b)[2].max() == 0.0


def test_move_to_index_maps_points_row_major_and_pass_last():
    assert move_to_index((0, 0), 5) == 0
    assert move_to_index((1, 2), 5) == 7
    assert move_to_index(PASS, 5) == 25


@pytest.mark.parametrize("size", [5, 9, 13, 19])
def test_network_works_for_any_board_size(size):
    net = PolicyValueNet(channels=8, blocks=1)
    x = torch.zeros(2, 3, size, size)
    policy, value = net(x)
    assert policy.shape == (2, size * size + 1)
    assert value.shape == (2,)


def test_value_is_between_minus_one_and_one():
    net = PolicyValueNet(channels=8, blocks=1)
    _, value = net(torch.randn(4, 3, 5, 5))
    assert (value >= -1).all() and (value <= 1).all()


def test_predict_gives_probabilities_over_legal_moves_only():
    b = small_board()
    net = PolicyValueNet(channels=8, blocks=1)
    priors, value = predict(net, b)
    assert set(priors) == set(b.legal_moves())
    assert sum(priors.values()) == pytest.approx(1.0, abs=1e-5)
    assert all(p >= 0 for p in priors.values())
    assert -1 <= value <= 1


def test_predict_does_not_change_the_board():
    b = small_board()
    before = b.grid.copy()
    predict(PolicyValueNet(channels=8, blocks=1), b)
    assert (b.grid == before).all()
