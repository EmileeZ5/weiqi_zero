"""The coach only says what can be seen on the board."""

from weiqi_zero.engine.board import BLACK, Board
from weiqi_zero.server.coach import explain


def said(diagram, point, number=30):
    return [n.text for n in explain(Board.from_string(diagram), BLACK, point, number)]


EMPTY_ROWS = [".........."[:9]] * 9


def board(*rows):
    return "\n".join([*rows, *EMPTY_ROWS[len(rows) :]])


def test_a_capture_is_reported_with_its_size():
    notes = explain(Board.from_string(board("OOX......", "X........")), BLACK, (1, 1), 5)
    assert notes[0].text == "Captures {n} stones." and notes[0].vars == {"n": 2}


def has(notes, word):
    return any(word in note for note in notes)


def test_atari_rescue_and_self_atari():
    assert has(said(board(".X.......", "XO......."), (1, 2)), "Atari")
    assert has(said(board("XO.......", "........."), (1, 0)), "Rescues")
    assert not has(said(board(".........", "OX.......", ".O......."), (1, 2)), "Rescues")
    assert has(said(board(".O.......", "........."), (0, 0)), "one liberty")
    assert not has(said(board(".O.......", "O........"), (1, 1)), "one liberty")


def test_quiet_moves_describe_where_they_are():
    assert said(board(), (2, 2), 1) == ["Takes a corner, the easiest place to make territory."]
    assert "first-line" in said(board(), (0, 4), 1)[0]
    assert said(board(), (4, 4)) == ["Stakes out a new part of the board."]
    assert said(board(), None) == ["Passes: nothing left seems worth playing."]
