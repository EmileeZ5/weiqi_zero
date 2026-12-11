"""Week 1 tests: neighbors, groups, liberties, captures.

All of these should pass once board.py is done. Run with: pytest -v
"""

import pytest

from weiqi_zero.engine.board import BLACK, EMPTY, PASS, WHITE, Board

# ----------------------------------------------------------------------
# Helpers (these already pass)
# ----------------------------------------------------------------------


def test_new_board_is_empty():
    b = Board()
    assert b.size == 9
    assert (b.grid == EMPTY).all()


def test_from_string_round_trip():
    b = Board.from_string(
        """
        X O .
        . X .
        . . O
        """
    )
    assert b[(0, 0)] == BLACK
    assert b[(0, 1)] == WHITE
    assert b[(2, 2)] == WHITE
    assert Board.from_string(str(b)).grid.tolist() == b.grid.tolist()


def test_from_string_rejects_non_square():
    with pytest.raises(ValueError):
        Board.from_string("X O .\n. .")


# ----------------------------------------------------------------------
# neighbors
# ----------------------------------------------------------------------


@pytest.mark.parametrize(
    "point, expected",
    [((0, 0), 2), ((8, 8), 2), ((0, 4), 3), ((8, 3), 3), ((4, 0), 3), ((4, 4), 4)],
)
def test_neighbor_counts(point, expected):
    assert len(Board().neighbors(point)) == expected


def test_neighbors_are_orthogonal():
    assert set(Board().neighbors((4, 4))) == {(3, 4), (5, 4), (4, 3), (4, 5)}


# ----------------------------------------------------------------------
# play: basics
# ----------------------------------------------------------------------


def test_play_places_stone():
    b = Board()
    b.play((2, 3), BLACK)
    assert b[(2, 3)] == BLACK


def test_play_on_occupied_point_raises():
    b = Board()
    b.play((2, 3), BLACK)
    with pytest.raises(ValueError):
        b.play((2, 3), WHITE)


@pytest.mark.parametrize("point", [(-1, 0), (0, -1), (9, 0), (0, 9)])
def test_play_off_board_raises(point):
    with pytest.raises(ValueError):
        Board().play(point, BLACK)


def test_play_without_capture_returns_zero():
    assert Board().play((4, 4), BLACK) == 0


# ----------------------------------------------------------------------
# groups
# ----------------------------------------------------------------------


def test_single_stone_is_its_own_group():
    b = Board()
    b.play((4, 4), BLACK)
    assert b.get_group((4, 4)) == {(4, 4)}


def test_connected_stones_form_one_group():
    b = Board.from_string(
        """
        . . . . .
        . X X . .
        . . X . .
        . . . . .
        . . . . .
        """
    )
    expected = {(1, 1), (1, 2), (2, 2)}
    assert b.get_group((1, 1)) == expected
    assert b.get_group((2, 2)) == expected


def test_diagonal_stones_are_separate_groups():
    b = Board.from_string(
        """
        X .
        . X
        """
    )
    assert b.get_group((0, 0)) == {(0, 0)}


def test_group_stops_at_other_colour():
    b = Board.from_string(
        """
        X O X
        . . .
        . . .
        """
    )
    assert b.get_group((0, 0)) == {(0, 0)}
    assert b.get_group((0, 1)) == {(0, 1)}


def test_get_group_on_empty_point_raises():
    with pytest.raises(ValueError):
        Board().get_group((4, 4))


# ----------------------------------------------------------------------
# liberties
# ----------------------------------------------------------------------


def test_center_stone_has_four_liberties():
    b = Board()
    b.play((4, 4), BLACK)
    assert b.liberties({(4, 4)}) == {(3, 4), (5, 4), (4, 3), (4, 5)}


def test_corner_stone_has_two_liberties():
    b = Board()
    b.play((0, 0), BLACK)
    assert b.liberties({(0, 0)}) == {(0, 1), (1, 0)}


def test_shared_liberties_count_once():
    b = Board.from_string(
        """
        . . . . .
        . X . . .
        . X . . .
        . . . . .
        . . . . .
        """
    )
    group = b.get_group((1, 1))
    assert len(b.liberties(group)) == 6


def test_opponent_stones_take_away_liberties():
    b = Board.from_string(
        """
        . O .
        O X .
        . . .
        """
    )
    assert b.liberties({(1, 1)}) == {(1, 2), (2, 1)}


# ----------------------------------------------------------------------
# captures
# ----------------------------------------------------------------------


def test_capture_single_stone_in_center():
    b = Board.from_string(
        """
        . . . . .
        . . O . .
        . O X O .
        . . . . .
        . . . . .
        """
    )
    assert b.play((3, 2), WHITE) == 1
    assert b[(2, 2)] == EMPTY


def test_capture_in_corner():
    b = Board.from_string(
        """
        X O .
        . . .
        . . .
        """
    )
    assert b.play((1, 0), WHITE) == 1
    assert b[(0, 0)] == EMPTY


def test_capture_group_of_two():
    b = Board.from_string(
        """
        . O O .
        O X X O
        . O . .
        . . . .
        """
    )
    assert b.play((2, 2), WHITE) == 2
    assert b[(1, 1)] == EMPTY
    assert b[(1, 2)] == EMPTY


def test_no_capture_while_a_liberty_remains():
    b = Board.from_string(
        """
        . O .
        O X .
        . . .
        """
    )
    assert b.play((2, 1), WHITE) == 0
    assert b[(1, 1)] == BLACK


def test_capture_two_groups_with_one_move():
    b = Board.from_string(
        """
        O X . X O
        . O . O .
        . . . . .
        . . . . .
        . . . . .
        """
    )
    assert b.play((0, 2), WHITE) == 2
    assert b[(0, 1)] == EMPTY
    assert b[(0, 3)] == EMPTY
    assert b[(0, 2)] == WHITE


def test_capture_is_resolved_before_own_liberties():
    # Black's move at (1, 2) has no liberties of its own when placed,
    # but it captures the white stone at (1, 1), so it is legal and stays.
    b = Board.from_string(
        """
        . X O .
        X O . O
        . X O .
        . . . .
        """
    )
    assert b.play((1, 2), BLACK) == 1
    assert b[(1, 1)] == EMPTY
    assert b[(1, 2)] == BLACK


def test_captures_do_not_touch_own_stones():
    b = Board.from_string(
        """
        . . . . .
        . . O . .
        . O X O .
        . . . . .
        . . . . .
        """
    )
    b.play((3, 2), WHITE)
    for point in [(1, 2), (2, 1), (2, 3), (3, 2)]:
        assert b[point] == WHITE


# ----------------------------------------------------------------------
# suicide
# ----------------------------------------------------------------------


def test_suicide_single_stone_raises_and_board_unchanged():
    b = Board.from_string(
        """
        . X .
        X . .
        . . .
        """
    )
    before = b.grid.copy()  # .copy() so `before` is not the same array as b.grid
    with pytest.raises(ValueError):
        b.play((0, 0), WHITE)
    assert (b.grid == before).all()


def test_suicide_that_joins_a_group_with_no_liberties_raises():
    # White at (0, 0) joins (0, 1); the two-stone group has no liberties
    # and captures nothing, so the move is illegal.
    b = Board.from_string(
        """
        . O X
        X X .
        . . .
        """
    )
    before = b.grid.copy()
    with pytest.raises(ValueError):
        b.play((0, 0), WHITE)
    assert (b.grid == before).all()


def test_joining_a_group_that_keeps_a_liberty_is_legal():
    # White at (0, 0) has no empty neighbour itself, but joins (0, 1),
    # which still has the liberty at (0, 2). Not suicide.
    b = Board.from_string(
        """
        . O .
        X . .
        . . .
        """
    )
    assert b.play((0, 0), WHITE) == 0
    assert b[(0, 0)] == WHITE


# ----------------------------------------------------------------------
# ko
# ----------------------------------------------------------------------

KO_POSITION = """
    . X O .
    X O . O
    . X O .
    . . . .
"""


def test_ko_immediate_recapture_raises_and_board_unchanged():
    b = Board.from_string(KO_POSITION)
    assert b.play((1, 2), BLACK) == 1  # black captures the white stone at (1, 1)
    before = b.grid.copy()
    # White retaking at (1, 1) would capture (1, 2) and recreate the
    # position from before black's move. That is ko.
    with pytest.raises(ValueError):
        b.play((1, 1), WHITE)
    assert (b.grid == before).all()


def test_ko_recapture_is_legal_after_a_move_elsewhere():
    b = Board.from_string(KO_POSITION)
    b.play((1, 2), BLACK)
    b.play((3, 3), WHITE)  # white plays elsewhere
    b.play((3, 0), BLACK)  # black answers elsewhere
    assert b.play((1, 1), WHITE) == 1  # the position is now different
    assert b[(1, 2)] == EMPTY


def test_rejected_ko_move_does_not_use_up_the_turn_history():
    b = Board.from_string(KO_POSITION)
    b.play((1, 2), BLACK)
    with pytest.raises(ValueError):
        b.play((1, 1), WHITE)
    # A rejected move is not a move: white can still play elsewhere.
    assert b.play((3, 3), WHITE) == 0


# ----------------------------------------------------------------------
# passing and game end
# ----------------------------------------------------------------------


def test_pass_returns_zero_and_leaves_board_unchanged():
    b = Board.from_string(KO_POSITION)
    before = b.grid.copy()
    assert b.play(PASS, BLACK) == 0
    assert (b.grid == before).all()


def test_one_pass_does_not_end_the_game():
    b = Board()
    b.play(PASS, BLACK)
    assert not b.is_over()


def test_two_passes_in_a_row_end_the_game():
    b = Board()
    b.play(PASS, BLACK)
    b.play(PASS, WHITE)
    assert b.is_over()


def test_a_stone_between_passes_resets_the_count():
    b = Board()
    b.play(PASS, BLACK)
    b.play((4, 4), WHITE)
    b.play(PASS, BLACK)
    assert not b.is_over()


def test_rejected_move_does_not_reset_the_pass_count():
    b = Board()
    b.play((4, 4), BLACK)
    b.play(PASS, WHITE)
    with pytest.raises(ValueError):
        b.play((4, 4), BLACK)  # occupied, rejected
    b.play(PASS, BLACK)
    assert b.is_over()


def test_no_moves_after_the_game_is_over():
    b = Board()
    b.play(PASS, BLACK)
    b.play(PASS, WHITE)
    before = b.grid.copy()
    with pytest.raises(ValueError):
        b.play((4, 4), BLACK)
    with pytest.raises(ValueError):
        b.play(PASS, BLACK)
    assert (b.grid == before).all()


# ----------------------------------------------------------------------
# scoring (area scoring: stones + empty points only one colour touches)
# ----------------------------------------------------------------------


def test_empty_board_scores_zero_for_both():
    assert Board().score() == (0, 0)


def test_stones_count_for_their_owner():
    b = Board.from_string(
        """
        X . .
        . O .
        . . O
        """
    )
    # The empty points touch both colours, so nobody owns them.
    assert b.score() == (1, 2)


def test_empty_region_belongs_to_the_only_colour_it_touches():
    b = Board.from_string(
        """
        . X O
        . X O
        . X O
        """
    )
    assert b.score() == (6, 3)  # black: 3 stones + 3 empty points


def test_region_touching_both_colours_is_neutral():
    b = Board.from_string(
        """
        X . O
        X . O
        X . O
        """
    )
    assert b.score() == (3, 3)


def test_scoring_does_not_change_the_board():
    b = Board.from_string(
        """
        . X O
        . X O
        . X O
        """
    )
    before = b.grid.copy()
    b.score()
    assert (b.grid == before).all()


def test_komi_decides_the_winner():
    b = Board.from_string(
        """
        . X O
        . X O
        . X O
        """
    )
    # Black 6, white 3.
    assert b.winner(komi=2.5) == BLACK
    assert b.winner(komi=3.5) == WHITE


def test_default_komi_is_7_5():
    b = Board.from_string(
        """
        . X O
        . X O
        . X O
        """
    )
    assert b.winner() == WHITE  # 6 < 3 + 7.5


# ----------------------------------------------------------------------
# helpers for search: to_play, copy, legal_moves
# ----------------------------------------------------------------------


def test_black_moves_first():
    assert Board().to_play == BLACK


def test_turn_alternates_after_moves_and_passes():
    b = Board()
    b.play((4, 4), BLACK)
    assert b.to_play == WHITE
    b.play(PASS, WHITE)
    assert b.to_play == BLACK


def test_rejected_move_does_not_change_whose_turn_it_is():
    b = Board()
    b.play((4, 4), BLACK)
    with pytest.raises(ValueError):
        b.play((4, 4), WHITE)
    assert b.to_play == WHITE


def test_copy_is_independent_of_the_original():
    b = Board()
    c = b.copy()
    c.play((4, 4), BLACK)
    assert b[(4, 4)] == EMPTY
    assert b.to_play == BLACK


def test_copy_keeps_ko_and_pass_state():
    b = Board.from_string(KO_POSITION)
    b.play((1, 2), BLACK)
    c = b.copy()
    with pytest.raises(ValueError):
        c.play((1, 1), WHITE)  # ko still applies on the copy
    b2 = Board()
    b2.play(PASS, BLACK)
    assert b2.copy().passes == 1


def test_legal_moves_on_empty_board_are_every_point_plus_pass():
    moves = Board(3).legal_moves()
    assert len(moves) == 10
    assert PASS in moves
    assert (1, 1) in moves


def test_legal_moves_skip_occupied_points():
    b = Board(3)
    b.play((1, 1), BLACK)
    assert (1, 1) not in b.legal_moves()


def test_legal_moves_skip_suicide():
    b = Board.from_string(
        """
        . X .
        X . .
        . . .
        """
    )
    assert (0, 0) not in b.legal_moves(WHITE)
    assert (0, 0) in b.legal_moves(BLACK)


def test_legal_moves_skip_ko_recapture():
    b = Board.from_string(KO_POSITION)
    b.play((1, 2), BLACK)
    assert (1, 1) not in b.legal_moves()  # white to play by default


def test_legal_moves_do_not_change_the_board():
    b = Board.from_string(KO_POSITION)
    before = b.grid.copy()
    b.legal_moves(WHITE)
    assert (b.grid == before).all()
    assert b.passes == 0


def test_no_legal_moves_when_the_game_is_over():
    b = Board(3)
    b.play(PASS, BLACK)
    b.play(PASS, WHITE)
    assert b.legal_moves() == []


def test_changing_a_neighbors_result_does_not_affect_later_calls():
    b = Board()
    first = b.neighbors((4, 4))
    first.clear()
    assert len(b.neighbors((4, 4))) == 4
    assert len(Board().neighbors((4, 4))) == 4


def test_neighbors_work_on_every_board_size():
    for size in (9, 13, 19):
        b = Board(size)
        assert len(b.neighbors((0, 0))) == 2
        assert len(b.neighbors((size - 1, size // 2))) == 3
        assert len(b.neighbors((size // 2, size // 2))) == 4
