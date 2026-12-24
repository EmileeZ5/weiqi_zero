"""Tests for password rules, sessions and deleting an account."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app

PASSWORD = "long enough pw"


@pytest.fixture
def client():
    return TestClient(create_app(ai=lambda board: PASS))


def sign_up(client, name="alice"):
    response = client.post("/auth/register", json={"username": name, "password": PASSWORD})
    return {"Authorization": f"Bearer {response.json()['token']}"}


def log_in(client, password=PASSWORD):
    return client.post("/auth/login", json={"username": "alice", "password": password})


@pytest.mark.parametrize("password", ["password123", "xxalicexx99", "aaaaaaaaaa"])
def test_easy_passwords_are_refused(client, password):
    response = client.post("/auth/register", json={"username": "alice", "password": password})
    assert response.status_code == 422


def test_changing_the_password_signs_out_everywhere_else(client):
    here = sign_up(client)
    elsewhere = {"Authorization": f"Bearer {log_in(client).json()['token']}"}
    body = {"current_password": PASSWORD, "new_password": "a brand new secret"}
    assert client.put("/auth/password", json=body, headers=here).status_code == 204
    assert client.get("/auth/me", headers=here).status_code == 200
    assert client.get("/auth/me", headers=elsewhere).status_code == 401
    assert log_in(client).status_code == 401
    assert log_in(client, "a brand new secret").status_code == 200


def test_the_current_password_is_needed_and_guesses_are_limited(client):
    here = sign_up(client)
    body = {"current_password": "wrong guess", "new_password": "a brand new secret"}
    codes = [client.put("/auth/password", json=body, headers=here).status_code for _ in range(6)]
    assert codes == [403] * 5 + [429]


def test_sessions_can_be_listed_and_ended(client):
    here = sign_up(client)
    elsewhere = {"Authorization": f"Bearer {log_in(client).json()['token']}"}
    sessions = client.get("/auth/sessions", headers=here).json()
    assert sorted(s["current"] for s in sessions) == [False, True]
    assert client.post("/auth/sessions/end-others", headers=here).status_code == 204
    assert client.get("/auth/me", headers=elsewhere).status_code == 401
    assert len(client.get("/auth/sessions", headers=here).json()) == 1


def test_deleting_an_account_removes_it_and_its_games(client):
    here = sign_up(client)
    game = client.post("/games", json={}, headers=here).json()
    url = "/auth/account/delete"
    assert client.post(url, json={"password": "nope"}, headers=here).status_code == 403
    assert client.post(url, json={"password": PASSWORD}, headers=here).status_code == 204
    assert client.get("/auth/me", headers=here).status_code == 401
    assert client.get(f"/games/{game['id']}").status_code == 404
    # A new account with the same name starts clean.
    again = sign_up(client)
    assert client.get("/users/me/games", headers=again).json() == []


def test_replies_carry_security_headers(client):
    response = client.post("/auth/register", json={"username": "bo", "password": PASSWORD})
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["cache-control"] == "no-store"
