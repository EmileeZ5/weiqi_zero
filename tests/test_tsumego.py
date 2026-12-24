"""The solver against shapes every Go player knows."""

from weiqi_zero.engine.board import Board
from weiqi_zero.tsumego import Problem, bit


def solver(top_row, second="O O O O X . . . .", third="X X X X X . . . ."):
    rows = [top_row, second, third] + [". . . . . . . . ."] * 6
    board = Board.from_string("\n".join(rows))
    return Problem.from_board(board, (1, 0))


def test_three_in_a_row_dies_to_the_middle_point():
    pr = solver(". . . O X . . . .")
    assert pr.killing_moves(pr.black, pr.white, 9) == [bit((0, 1))]


def test_four_in_a_row_is_alive():
    pr = solver(". . . . O X . . .", "O O O O O X . . .", "X X X X X X . . .")
    assert pr.killing_moves(pr.black, pr.white, 11) == []


def test_two_eyes_can_never_be_killed():
    pr = solver(". O . O X . . . .")
    assert pr.killing_moves(pr.black, pr.white, 9) == []
    assert pr.can_still_live(pr.black, pr.white)
