"""Tests for Chinese and Japanese counting, and for resigning."""

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.scoring import count
from weiqi_zero.server.app import create_app


def test_chinese_counts_stones_and_japanese_counts_captures():
    moves = [[0, 1], [0, 0], [1, 0]]  # Black takes the White corner stone
    board = Board(9)
    for number, move in enumerate(moves):
        board.play(tuple(move), BLACK if number % 2 == 0 else WHITE)
    chinese, japanese = count(board, moves, "chinese"), count(board, moves, "japanese")
    assert (chinese.black.stones, chinese.black.territory, chinese.black.total) == (2, 79, 81)
    assert (japanese.black.captures, japanese.black.total) == (1, 80)
    assert (chinese.komi, japanese.komi) == (7.5, 6.5)
    assert chinese.territory[0][0] == BLACK


def client():
    return TestClient(create_app(ai=lambda board: PASS))


def test_a_game_keeps_its_counting_rules():
    web = client()
    game = web.post("/games", json={"size": 9, "mode": "local", "scoring": "japanese"}).json()
    assert (game["scoring"], game["komi"]) == ("japanese", 6.5)
    assert web.get(f"/games/{game['id']}").json()["scoring"] == "japanese"


def test_resigning_ends_the_game_for_good():
    web = client()
    game = web.post("/games", json={"size": 9, "mode": "local"}).json()
    over = web.post(f"/games/{game['id']}/resign").json()
    assert (over["over"], over["winner"], over["resigned"]) == (True, "white", "black")
    move = web.post(f"/games/{game['id']}/move", json={"row": 1, "col": 1})
    assert move.status_code == 409
    assert web.post(f"/games/{game['id']}/resign").status_code == 409


def test_a_replay_keeps_the_counting_rule_the_game_was_played_with():
    web = client()
    game = web.post("/games", json={"size": 9, "mode": "local", "scoring": "japanese"}).json()
    for _ in range(2):
        web.post(f"/games/{game['id']}/move", json={"is_pass": True})
    assert web.get(f"/games/{game['id']}/replay").json()["rules"] == "japanese"


def test_a_replay_says_how_many_points_the_game_was_won_by():
    web = client()
    game = web.post("/games", json={"size": 9, "mode": "local"}).json()
    for move in ({"row": 4, "col": 4}, {"row": 2, "col": 2}, {"is_pass": True}, {"is_pass": True}):
        web.post(f"/games/{game['id']}/move", json=move)
    assert web.get(f"/games/{game['id']}/replay").json()["result"] == "W+7.5"


def test_anyone_with_the_link_can_replay_a_finished_game():
    web = client()
    token = web.post(
        "/auth/register", json={"username": "sharer", "password": "a-long-passphrase"}
    ).json()["token"]
    mine = {"Authorization": f"Bearer {token}"}
    game = web.post("/games", json={"size": 9, "mode": "ai"}, headers=mine).json()
    assert web.get(f"/games/{game['id']}/replay").status_code == 409  # not over yet
    web.post(f"/games/{game['id']}/resign", headers=mine)

    shared = web.get(f"/games/{game['id']}/replay")  # no login
    assert shared.status_code == 200
    assert (shared.json()["id"], shared.json()["komi"]) == (game["id"], 7.5)
    assert "sharer" not in shared.text  # the link shows the moves, not who played
    assert web.get(f"/games/{game['id']}").status_code == 401  # the game itself stays private
