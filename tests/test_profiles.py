"""Tests for public player profiles and reviewing your own games."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app
from weiqi_zero.server.security import Limits


class OpenDoors(Limits):
    def wait(self, rule, client):
        return 0


@pytest.fixture
def client():
    return TestClient(create_app(ai=lambda board: PASS))


def sign_up(client, name="alice"):
    body = {"username": name, "password": "long enough pw"}
    token = client.post("/auth/register", json=body).json()["token"]
    return {"Authorization": f"Bearer {token}"}


def finish_a_game(client, headers):
    game = client.post("/games", json={"size": 9}, headers=headers).json()
    client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}, headers=headers)
    client.post(f"/games/{game['id']}/move", json={"is_pass": True}, headers=headers)
    return game["id"]


def test_a_profile_counts_finished_games_and_shows_nothing_secret(client):
    finish_a_game(client, sign_up(client))
    profile = client.get("/users/Alice").json()
    assert set(profile) == {"username", "joined", "played", "wins", "sizes", "recent", "bio", "avatar"}
    assert (profile["username"], profile["played"]) == ("alice", 1)
    (game,) = profile["recent"]
    assert set(game) == {"id", "size", "colour", "won", "moves", "date"}
    # Anyone can replay it from the profile; it still names nobody.
    replay = client.get(f"/games/{game['id']}/replay").json()
    assert len(replay["moves"]) == game["moves"] and replay["black"] == "Black"
    assert client.get("/users/nobody").status_code == 404


def test_only_the_owner_can_review_a_game(client):
    headers = sign_up(client)
    game_id = finish_a_game(client, headers)
    replay = client.get(f"/users/me/games/{game_id}", headers=headers).json()
    assert replay["moves"][0]["point"] == [4, 4]
    assert replay["black"] == "alice"
    assert client.get(f"/users/me/games/{game_id}").status_code == 401
    other = sign_up(client, "bob")
    assert client.get(f"/users/me/games/{game_id}", headers=other).status_code == 404


def test_search_finds_names_by_their_start_and_wildcards_are_plain_text(client):
    for name in ("amy", "amber", "bob", "a_z"):
        sign_up(client, name)
    assert client.get("/users", params={"q": "AM"}).json() == ["amber", "amy"]
    assert client.get("/users", params={"q": "%"}).json() == []
    assert client.get("/users", params={"q": "a_"}).json() == ["a_z"]
    assert client.get("/users").json() == []


def test_you_can_write_a_bio_only_when_logged_in(client):
    headers = sign_up(client)
    assert client.put("/users/me/bio", json={"bio": "  I play  Go "}, headers=headers).status_code == 204
    assert client.get("/users/alice").json()["bio"] == "I play Go"
    assert client.put("/users/me/bio", json={"bio": "x"}).status_code == 401
    assert client.put("/users/me/bio", json={"bio": "x" * 161}, headers=headers).status_code == 422


def test_the_most_active_players_are_those_who_finished_the_most_games(client):
    sign_up(client, "idle")
    finish_a_game(client, sign_up(client, "once"))
    busy = sign_up(client, "busy")
    finish_a_game(client, busy)
    finish_a_game(client, busy)
    listed = client.get("/players/active").json()
    assert [(p["username"], p["played"]) for p in listed] == [("busy", 2), ("once", 1)]
    assert set(listed[0]) == {"username", "played", "wins", "avatar"}


def test_the_active_list_holds_at_most_fifty_players():
    client = TestClient(create_app(ai=lambda board: PASS, limits=OpenDoors()))
    for n in range(52):
        finish_a_game(client, sign_up(client, f"player{n:02}"))
    assert len(client.get("/players/active").json()) == 50


def test_you_can_choose_a_kitten_and_go_back_to_your_initial(client):
    headers = sign_up(client)
    assert client.get("/users/alice").json()["avatar"] == 0
    assert client.put("/users/me/avatar", json={"avatar": 7}, headers=headers).status_code == 204
    assert client.get("/users/alice").json()["avatar"] == 7
    assert client.get("/auth/me", headers=headers).json()["avatar"] == 7
    login = {"username": "alice", "password": "long enough pw"}
    assert client.post("/auth/login", json=login).json()["avatar"] == 7
    finish_a_game(client, headers)
    assert client.get("/players/active").json()[0]["avatar"] == 7
    client.put("/users/me/avatar", json={"avatar": 0}, headers=headers)
    assert client.get("/users/alice").json()["avatar"] == 0


@pytest.mark.parametrize("choice", [-1, 14, "../../etc", 1.5])
def test_only_the_offered_kittens_can_be_chosen(client, choice):
    headers = sign_up(client)
    response = client.put("/users/me/avatar", json={"avatar": choice}, headers=headers)
    assert response.status_code == 422


def test_guests_cannot_choose_a_kitten(client):
    assert client.put("/users/me/avatar", json={"avatar": 1}).status_code == 401
