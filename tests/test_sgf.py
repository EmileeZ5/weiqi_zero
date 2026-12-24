"""Tests for reading game records (SGF files) and replaying them."""

import pytest

from weiqi_zero.engine.board import BLACK, PASS, WHITE
from weiqi_zero.sgf import parse_sgf, replay_moves

# White at (0, 0) is captured by Black's second stone.
CAPTURE = "(;GM[1]SZ[9]PB[Ann]PW[Bo]RE[B+2.5]DT[1846-09-11];B[ba];W[aa];B[ab];W[])"


def test_reads_names_size_and_moves():
    record = parse_sgf(CAPTURE)
    assert (record.size, record.black, record.white) == (9, "Ann", "Bo")
    assert (record.result, record.date) == ("B+2.5", "1846-09-11")
    assert record.moves == [(BLACK, (0, 1)), (WHITE, (0, 0)), (BLACK, (1, 0)), (WHITE, PASS)]


def test_only_the_main_line_is_kept():
    record = parse_sgf("(;SZ[9];B[cc](;W[dd];B[ee])(;W[ff]))")
    assert [point for _, point in record.moves] == [(2, 2), (3, 3), (4, 4)]


def test_handicap_stones_and_escaped_text():
    record = parse_sgf(r"(;SZ[19]EV[Cup \[final\]]AB[pd][dp];W[dd])")
    assert record.event == "Cup [final]"
    assert record.black_setup == [(3, 15), (15, 3)]
    assert record.moves == [(WHITE, (3, 3))]


@pytest.mark.parametrize("text", ["", "hello", "(;SZ[50])", "(;SZ[9];B[zz])", "(;SZ[9];B[aa"])
def test_rejects_files_that_are_not_go_records(text):
    with pytest.raises(ValueError):
        parse_sgf(text)


def test_replay_reports_captures():
    steps = replay_moves(parse_sgf(CAPTURE))
    assert [step.captured for step in steps] == [[], [], [(0, 0)], []]


def test_replay_rejects_an_illegal_move():
    with pytest.raises(ValueError, match="move 2"):
        replay_moves(parse_sgf("(;SZ[9];B[aa];W[aa])"))
