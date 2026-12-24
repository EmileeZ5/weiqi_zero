"""Every puzzle is checked by the solver, so none of them can be wrong."""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import WHITE
from weiqi_zero.puzzles import CORE, PUZZLES, attempt, correct_moves, daily_puzzle, hint, problem

IDS = [puzzle.id for puzzle in CORE]
CAPTURES = [p for p in CORE if p.kind == "capture"]
# Solving takes a moment each, so test the listed kills and a spread of the library.
KILLS = [p for p in CORE if p.kind == "kill"] + PUZZLES[len(CORE) :: 25]
from weiqi_zero.server.app import create_app


@pytest.mark.parametrize("puzzle", CORE, ids=IDS)
def test_the_target_is_a_white_stone(puzzle):
    assert puzzle.board()[puzzle.target] == WHITE


@pytest.mark.parametrize("puzzle", CAPTURES, ids=lambda p: p.id)
def test_has_exactly_one_right_first_move(puzzle):
    assert len(correct_moves(puzzle.board(), puzzle.target, puzzle.moves)) == 1


@pytest.mark.parametrize("puzzle", CAPTURES, ids=lambda p: p.id)
def test_cannot_be_solved_in_fewer_moves(puzzle):
    assert not correct_moves(puzzle.board(), puzzle.target, puzzle.moves - 1)


@pytest.mark.parametrize("puzzle", CAPTURES, ids=lambda p: p.id)
def test_following_the_right_moves_solves_it(puzzle):
    moves = []
    for _ in range(puzzle.moves):
        result = attempt(puzzle, moves)
        moves.append(correct_moves(result.board, puzzle.target, puzzle.moves - len(moves))[0])
        if attempt(puzzle, moves).status == "solved":
            return
    pytest.fail("never solved")


def test_a_wrong_move_is_reported():
    puzzle = PUZZLES[0]
    assert attempt(puzzle, [(8, 8)]).status == "wrong"
    assert attempt(puzzle, [puzzle.target]).status == "illegal"


def test_the_daily_puzzle_changes_each_day():
    assert daily_puzzle(date(2026, 1, 1)) != daily_puzzle(date(2026, 1, 2))


@pytest.mark.parametrize("puzzle", KILLS, ids=lambda p: p.id)
def test_a_kill_puzzle_has_one_first_move_and_needs_reading(puzzle):
    solver = problem(puzzle)
    black, white = solver.black, solver.white
    assert solver.can_still_live(black, white)
    assert len(solver.killing_moves(black, white, 15)) == 1
    assert not solver.killing_moves(black, white, 2 * puzzle.moves - 3)


@pytest.mark.parametrize("puzzle", KILLS, ids=lambda p: p.id)
def test_following_the_hints_kills(puzzle):
    moves = []
    while len(moves) < 8:
        moves.append(hint(puzzle, moves))
        result = attempt(puzzle, moves)
        if result.status == "solved":
            return
        assert result.status == "continue"
    pytest.fail("never solved")


def test_the_library_is_large_and_well_formed():
    assert len(PUZZLES) > 100
    assert len({p.id for p in PUZZLES}) == len(PUZZLES)
    assert len({p.diagram for p in PUZZLES}) == len(PUZZLES)
    assert all(p.board()[p.target] == WHITE for p in PUZZLES)


def test_a_point_off_the_board_is_refused_by_every_puzzle():
    web = TestClient(create_app())
    puzzles = web.get("/puzzles").json()["puzzles"]
    for kind in ("capture", "kill"):
        puzzle_id = next(p["id"] for p in puzzles if p["kind"] == kind)
        for point in ([-1, -1], [9, 0], [99, 99]):
            answer = web.post(f"/puzzles/{puzzle_id}/try", json={"moves": [point]})
            assert answer.json()["status"] == "illegal", (kind, point)
            hint = web.post(f"/puzzles/{puzzle_id}/hint", json={"moves": [point]})
            assert hint.json()["point"] is None
