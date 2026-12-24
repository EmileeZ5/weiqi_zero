"""Settings chosen when a game is made, and the mid-game area estimate."""

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import BLACK, WHITE, Board
from weiqi_zero.scoring import influence_map
from weiqi_zero.server.app import create_app


def test_influence_splits_a_board_between_two_walls():
    board = Board.from_string("\n".join(["..X...O.."] * 9))
    owners = influence_map(board)
    assert owners[4][0] == BLACK and owners[4][8] == WHITE and owners[4][4] == 0


def test_an_empty_board_belongs_to_nobody():
    assert not any(map(any, influence_map(Board(9))))


def test_a_game_can_hide_the_score_until_it_ends():
    web = TestClient(create_app())
    game = web.post("/games", json={"mode": "local", "score_check": False}).json()
    assert game["score"] is None and game["detail"] is None and game["territory"] == []
    done = web.post(f"/games/{game['id']}/resign").json()
    assert done["score"] and done["detail"]


def test_komi_is_chosen_when_the_game_is_made():
    web = TestClient(create_app())
    game = web.post("/games", json={"mode": "local", "komi": 0.5}).json()
    assert game["komi"] == 0.5
    web.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4})
    for _ in range(2):
        end = web.post(f"/games/{game['id']}/move", json={"is_pass": True}).json()
    assert end["winner"] == "black" and end["komi"] == 0.5
    assert web.post("/games", json={"komi": 100}).status_code == 422
