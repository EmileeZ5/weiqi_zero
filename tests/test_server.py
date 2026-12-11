"""Tests for the FastAPI server. The AI is replaced by a tiny stand-in so
tests are fast and predictable."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import EMPTY, PASS
from weiqi_zero.server.app import create_app


def first_empty_point_ai(board):
    """A stand-in AI: play the first empty point it can, else pass."""
    for move in board.legal_moves():
        if move is not PASS:
            return move
    return PASS


def always_pass_ai(board):
    return PASS


@pytest.fixture
def client():
    return TestClient(create_app(ai=first_empty_point_ai))


def new_game(client, **body):
    response = client.post("/games", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def stones(state):
    return sum(1 for row in state["board"] for v in row if v != EMPTY)


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_new_game_defaults_to_9x9_human_black(client):
    state = new_game(client)
    assert state["size"] == 9
    assert state["human"] == "black"
    assert state["to_play"] == "black"
    assert state["over"] is False
    assert stones(state) == 0


@pytest.mark.parametrize("size", [9, 13, 19])
def test_new_game_supports_three_board_sizes(client, size):
    state = new_game(client, size=size)
    assert len(state["board"]) == size
    assert len(state["board"][0]) == size


@pytest.mark.parametrize("size", [7, 0, 21])
def test_new_game_rejects_other_sizes(client, size):
    assert client.post("/games", json={"size": size}).status_code == 422


def test_human_move_gets_an_ai_reply(client):
    game_id = new_game(client)["id"]
    response = client.post(f"/games/{game_id}/move", json={"row": 4, "col": 4})
    assert response.status_code == 200
    state = response.json()
    assert stones(state) == 2
    assert state["board"][4][4] == 1  # black
    assert state["to_play"] == "black"
    assert state["ai_move"]["is_pass"] is False


def test_ai_plays_first_when_human_is_white(client):
    state = new_game(client, color="white")
    assert state["human"] == "white"
    assert stones(state) == 1
    assert state["to_play"] == "white"


def test_get_game_returns_the_same_state(client):
    created = new_game(client)
    fetched = client.get(f"/games/{created['id']}").json()
    assert fetched["board"] == created["board"]


def test_unknown_game_is_404(client):
    assert client.get("/games/nope").status_code == 404
    assert client.post("/games/nope/move", json={"row": 0, "col": 0}).status_code == 404


def test_illegal_move_is_400_and_changes_nothing(client):
    game_id = new_game(client)["id"]
    client.post(f"/games/{game_id}/move", json={"row": 4, "col": 4})
    before = client.get(f"/games/{game_id}").json()
    response = client.post(f"/games/{game_id}/move", json={"row": 4, "col": 4})
    assert response.status_code == 400
    assert client.get(f"/games/{game_id}").json()["board"] == before["board"]


def test_off_board_move_is_400(client):
    game_id = new_game(client)["id"]
    assert client.post(f"/games/{game_id}/move", json={"row": 9, "col": 0}).status_code == 400


def test_move_needs_row_and_col_unless_passing(client):
    game_id = new_game(client)["id"]
    assert client.post(f"/games/{game_id}/move", json={"row": 1}).status_code == 422


def test_two_passes_end_the_game_and_name_a_winner():
    client = TestClient(create_app(ai=always_pass_ai))
    game_id = new_game(client)["id"]
    state = client.post(f"/games/{game_id}/move", json={"is_pass": True}).json()
    assert state["over"] is True
    assert state["winner"] == "white"  # empty board: komi decides
    assert state["score"] == {"black": 0, "white": 0}


def test_no_moves_after_the_game_is_over():
    client = TestClient(create_app(ai=always_pass_ai))
    game_id = new_game(client)["id"]
    client.post(f"/games/{game_id}/move", json={"is_pass": True})
    response = client.post(f"/games/{game_id}/move", json={"row": 0, "col": 0})
    assert response.status_code == 409


def test_cors_allows_the_local_react_dev_server(client):
    response = client.options(
        "/games",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
