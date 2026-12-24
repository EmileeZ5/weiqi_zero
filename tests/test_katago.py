"""Tests for playing through KataGo, with a stand-in for the program itself."""

import random

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.katago import KataGo, gtp_point, levels
from weiqi_zero.server.app import create_app


class Fake:
    """Answers GTP commands and remembers what it was asked."""

    def __init__(self, move="E5", policy=None):
        self.asked, self.move, self.policy = [], move, policy

    def __call__(self, command):
        self.asked.append(command)
        if command.startswith("genmove"):
            return self.move
        if command.startswith("kata-raw-nn"):
            rows = "\n".join(" ".join(str(p) for p in row) for row in self.policy)
            return f"symmetry 0\nwhiteWin 0.5\npolicy\n{rows}\npolicyPass 0.0001\nwhiteOwnership"
        return ""


def test_points_are_named_as_on_a_real_board():
    assert gtp_point((0, 0), 9) == "A9"
    assert gtp_point((8, 8), 9) == "J1"  # there is no column I
    assert gtp_point((4, 4), 9) == "E5"


def test_it_is_told_the_position_and_asked_for_a_move():
    board = Board(9)
    board.play((4, 4), BLACK)
    fake = Fake(move="C3")
    assert KataGo(fake).best(board) == (6, 2)
    assert "boardsize 9" in fake.asked
    assert fake.asked[-1] == "genmove W"


def test_ko_is_kept_by_replaying_the_last_capture():
    board = Board.from_string(
        """
        . X O . .
        X O . O .
        . X O . .
        . . . . .
        . . . . .
        """
    )
    board.play((1, 2), BLACK)  # takes the stone at (1, 1): a ko
    fake = Fake(move="pass")
    assert KataGo(fake).best(board) is PASS
    assert fake.asked[-2] == "play B C4"  # the capture itself, so KataGo sees the ko
    assert "B4" in fake.asked[-3]  # in the position before it the white stone is still there


def test_an_illegal_answer_is_not_played():
    board = Board(9)
    board.play((4, 4), BLACK)
    move = KataGo(Fake(move="E5")).best(board)  # already taken
    assert move in board.legal_moves(WHITE)


def test_the_easier_levels_follow_the_instinct_and_stay_legal():
    board = Board(9)
    board.play((4, 4), BLACK)
    policy = [["NAN" if (r, c) == (4, 4) else 0.0 for c in range(9)] for r in range(9)]
    policy[2][2] = 1.0
    player = KataGo(Fake(policy=policy), rng=random.Random(1))
    assert player.instinct(board, temperature=1.0, slips=0.0) == (2, 2)
    for _ in range(30):
        assert player.instinct(board, temperature=2.0, slips=1.0) in board.legal_moves()


def test_every_level_plays_every_size():
    policy = [[0.01] * 19 for _ in range(19)]
    players = levels(KataGo(Fake(move="D4", policy=policy)))
    assert set(players) == {"easy", "medium", "hard"}
    for player in players.values():
        assert player(Board(19)) is not None


def test_the_site_says_who_you_are_playing():
    client = TestClient(create_app(ai=lambda board: PASS, opponent="KataGo"))
    assert client.get("/opponent").json() == {"name": "KataGo", "level_sizes": [9, 13, 19]}
    plain = TestClient(create_app(ai=lambda board: PASS))
    assert plain.get("/opponent").json() == {"name": "weiqi_zero AI", "level_sizes": [9]}
