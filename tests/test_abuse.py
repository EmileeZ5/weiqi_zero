"""Attacks the server should shrug off."""

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app
from weiqi_zero.server.security import LoginLimiter


def client():
    return TestClient(create_app(ai=lambda board: PASS))


def login(web, name):
    return web.post("/auth/login", json={"username": name, "password": "password123"})


def test_one_password_cannot_be_tried_on_endless_names():
    web = client()
    codes = [login(web, f"user{i}").status_code for i in range(30)]
    assert codes.count(401) == 20 and codes[-1] == 429


def test_accounts_and_games_cannot_be_made_without_end():
    web = client()
    account = {"password": "long enough pw"}
    codes = [
        web.post("/auth/register", json={"username": f"bot{i}", **account}).status_code
        for i in range(12)
    ]
    assert codes.count(201) == 10 and codes[-1] == 429
    codes = [web.post("/games", json={"size": 9, "mode": "local"}).status_code for _ in range(70)]
    assert codes.count(201) == 60 and codes[-1] == 429


def test_a_huge_request_is_refused_and_our_page_can_read_the_refusal():
    web = client()
    origin = {"Origin": "http://localhost:5173"}
    response = web.post("/records/replay", json={"sgf": "x" * 600_000}, headers=origin)
    assert response.status_code == 413
    assert response.headers["access-control-allow-origin"] == origin["Origin"]


def test_the_api_map_is_hidden_unless_asked_for():
    assert client().get("/docs").status_code == 404
    assert client().get("/openapi.json").status_code == 404
    assert TestClient(create_app(docs=True)).get("/docs").status_code == 200


def test_the_limiter_cannot_be_filled_without_end(monkeypatch):
    monkeypatch.setattr(LoginLimiter, "MAX_KEYS", 3)
    limiter = LoginLimiter()
    for i in range(10):
        limiter.record_failure(f"key{i}")
    assert len(limiter._failures) == 3
