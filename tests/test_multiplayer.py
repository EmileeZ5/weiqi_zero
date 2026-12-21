"""Tests for two-player games: sharing one computer, and online by invite."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.server.app import create_app


def forbidden_ai(board):
    raise AssertionError("the AI must not play in a two-player game")


@pytest.fixture
def client():
    return TestClient(create_app(ai=forbidden_ai))


def seat(token):
    return {"X-Seat-Token": token}


def stones(state):
    return sum(1 for row in state["board"] for v in row if v != 0)


# ------------------------------------------------------------ one computer


def new_local(client, **body):
    response = client.post("/games", json={"mode": "local", **body})
    assert response.status_code == 201, response.text
    return response.json()


def test_local_game_lets_both_colours_play_in_turn(client):
    game = new_local(client, size=9)
    assert game["mode"] == "local"
    assert game["you"] == "both"
    assert game["waiting"] is False
    assert game["to_play"] == "black"
    state = client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}).json()
    assert state["to_play"] == "white"
    state = client.post(f"/games/{game['id']}/move", json={"row": 2, "col": 2}).json()
    assert state["to_play"] == "black"
    assert stones(state) == 2
    assert state["last_move"] == {"row": 2, "col": 2, "is_pass": False}


def test_local_game_is_never_rated_even_when_logged_in(client):
    token = client.post(
        "/auth/register", json={"username": "ann", "password": "long enough pw"}
    ).json()["token"]
    response = client.post(
        "/games",
        json={"mode": "local"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.json()["rated"] is False


def test_local_game_ends_after_two_passes(client):
    game = new_local(client, size=9)
    client.post(f"/games/{game['id']}/move", json={"is_pass": True})
    state = client.post(f"/games/{game['id']}/move", json={"is_pass": True}).json()
    assert state["over"] is True
    assert state["winner"] == "white"  # empty board, komi
    again = client.post(f"/games/{game['id']}/move", json={"row": 0, "col": 0})
    assert again.status_code == 409


def test_illegal_local_move_is_rejected(client):
    game = new_local(client)
    client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4})
    response = client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4})
    assert response.status_code == 400


# ----------------------------------------------------------------- online


def new_online(client, **body):
    response = client.post("/games", json={"mode": "online", **body})
    assert response.status_code == 201, response.text
    return response.json()


def join(client, game_id):
    return client.post(f"/games/{game_id}/join")


def test_creating_an_online_game_gives_a_seat_and_waits(client):
    game = new_online(client, size=13)
    assert game["mode"] == "online"
    assert game["you"] == "black"
    assert game["waiting"] is True
    assert game["seat_token"]


def test_creator_can_choose_white(client):
    game = new_online(client, color="white")
    assert game["you"] == "white"
    joined = join(client, game["id"]).json()
    assert joined["you"] == "black"


def test_no_moves_until_the_friend_joins(client):
    game = new_online(client)
    response = client.post(
        f"/games/{game['id']}/move", json={"row": 4, "col": 4}, headers=seat(game["seat_token"])
    )
    assert response.status_code == 409


def test_joining_takes_the_other_seat_once(client):
    game = new_online(client)
    joined = join(client, game["id"])
    assert joined.status_code == 200
    body = joined.json()
    assert body["you"] == "white"
    assert body["waiting"] is False
    assert body["seat_token"] and body["seat_token"] != game["seat_token"]
    assert join(client, game["id"]).status_code == 409  # the game is full


def play(client, game_id, token, **move):
    return client.post(f"/games/{game_id}/move", json=move, headers=seat(token))


def test_two_players_alternate_moves(client):
    game = new_online(client)
    friend = join(client, game["id"]).json()
    black, white = game["seat_token"], friend["seat_token"]
    assert play(client, game["id"], black, row=4, col=4).status_code == 200
    assert play(client, game["id"], black, row=2, col=2).status_code == 409  # not your turn
    assert play(client, game["id"], white, row=2, col=2).status_code == 200
    state = play(client, game["id"], black, row=6, col=6).json()
    assert stones(state) == 3
    assert state["to_play"] == "white"


def test_moves_need_a_valid_seat_token(client):
    game = new_online(client)
    join(client, game["id"])
    url = f"/games/{game['id']}/move"
    assert client.post(url, json={"row": 4, "col": 4}).status_code == 403
    wrong = client.post(url, json={"row": 4, "col": 4}, headers=seat("nope"))
    assert wrong.status_code == 403


def test_anyone_can_watch_but_has_no_seat(client):
    game = new_online(client)
    join(client, game["id"])
    watcher = client.get(f"/games/{game['id']}").json()
    assert watcher["you"] is None
    assert watcher["seat_token"] is None
    mine = client.get(f"/games/{game['id']}", headers=seat(game["seat_token"])).json()
    assert mine["you"] == "black"
    assert mine["seat_token"] is None  # the token is only handed out once


def test_polling_shows_the_opponents_move(client):
    game = new_online(client)
    friend = join(client, game["id"]).json()
    play(client, game["id"], game["seat_token"], row=4, col=4)
    state = client.get(f"/games/{game['id']}", headers=seat(friend["seat_token"])).json()
    assert state["last_move"] == {"row": 4, "col": 4, "is_pass": False}
    assert state["to_play"] == "white"


def test_online_game_ends_and_is_unrated(client):
    game = new_online(client)
    friend = join(client, game["id"]).json()
    play(client, game["id"], game["seat_token"], is_pass=True)
    state = play(client, game["id"], friend["seat_token"], is_pass=True).json()
    assert state["over"] is True
    assert state["rated"] is False


def test_unknown_game_is_404(client):
    assert join(client, "nope").status_code == 404


def test_only_online_games_can_be_joined(client):
    local = new_local(client)
    assert join(client, local["id"]).status_code == 409
    ai_game = client.post("/games", json={}).json()
    assert join(client, ai_game["id"]).status_code == 409


def test_online_games_survive_a_server_restart(tmp_path):
    url = f"sqlite:///{tmp_path / 'g.db'}"
    first = TestClient(create_app(ai=forbidden_ai, database_url=url))
    game = new_online(first)
    friend = join(first, game["id"]).json()
    play(first, game["id"], game["seat_token"], row=4, col=4)

    second = TestClient(create_app(ai=forbidden_ai, database_url=url))
    state = second.get(f"/games/{game['id']}", headers=seat(friend["seat_token"])).json()
    assert state["you"] == "white"
    assert stones(state) == 1
    assert play(second, game["id"], friend["seat_token"], row=2, col=2).status_code == 200


def test_old_databases_get_the_new_columns(tmp_path):
    import sqlite3

    path = tmp_path / "old.db"
    connection = sqlite3.connect(path)
    connection.execute(
        "CREATE TABLE games (id VARCHAR(32) PRIMARY KEY, user_id INTEGER, size INTEGER,"
        " human INTEGER, moves JSON, over BOOLEAN, winner VARCHAR(5), rating_delta FLOAT,"
        " created_at DATETIME, finished_at DATETIME)"
    )
    connection.commit()
    connection.close()
    c = TestClient(create_app(ai=forbidden_ai, database_url=f"sqlite:///{path}"))
    assert new_local(c)["mode"] == "local"
