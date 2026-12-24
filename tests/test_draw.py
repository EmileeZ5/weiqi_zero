"""Agreeing a draw between two people."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app


@pytest.fixture
def client():
    return TestClient(create_app(ai=lambda board: PASS))


def seat(token):
    return {"X-Seat-Token": token}


def online(client):
    host = client.post("/games", json={"mode": "online"}).json()
    friend = client.post(f"/games/{host['id']}/join").json()
    return host["id"], seat(host["seat_token"]), seat(friend["seat_token"])


def test_on_one_computer_a_draw_ends_the_game_at_once(client):
    game = client.post("/games", json={"mode": "local"}).json()
    after = client.post(f"/games/{game['id']}/draw").json()
    assert (after["over"], after["drawn"], after["winner"]) == (True, True, "draw")
    move = client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4})
    assert move.status_code == 409
    assert client.get(f"/games/{game['id']}/replay").json()["result"] == "Draw"


def test_online_a_draw_needs_both_players(client):
    game_id, black, white = online(client)
    offered = client.post(f"/games/{game_id}/draw", headers=black).json()
    assert (offered["over"], offered["draw_offer"]) == (False, "black")
    again = client.post(f"/games/{game_id}/draw", headers=black).json()
    assert again["over"] is False  # offering twice is not agreeing
    agreed = client.post(f"/games/{game_id}/draw", headers=white).json()
    assert (agreed["drawn"], agreed["winner"], agreed["draw_offer"]) == (True, "draw", None)


def test_an_offer_can_be_declined_or_answered_by_playing_on(client):
    game_id, black, white = online(client)
    client.post(f"/games/{game_id}/draw", headers=black)
    assert client.post(f"/games/{game_id}/draw/decline", headers=white).json()["draw_offer"] is None

    client.post(f"/games/{game_id}/draw", headers=black)
    mine = client.post(f"/games/{game_id}/move", json={"row": 4, "col": 4}, headers=black).json()
    assert mine["draw_offer"] == "black"  # the offer goes with your move
    theirs = client.post(f"/games/{game_id}/move", json={"row": 3, "col": 3}, headers=white).json()
    assert theirs["draw_offer"] is None


def test_only_players_may_draw_and_the_computer_never_does(client):
    game_id, _black, _white = online(client)
    assert client.post(f"/games/{game_id}/draw").status_code == 403
    assert client.post(f"/games/{game_id}/draw/decline").status_code == 403
    against_ai = client.post("/games").json()
    assert client.post(f"/games/{against_ai['id']}/draw").status_code == 409
