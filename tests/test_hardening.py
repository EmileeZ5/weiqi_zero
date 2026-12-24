"""Protections a public deployment needs."""

import threading
import time

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app, origins_from


@pytest.fixture
def client():
    return TestClient(create_app(ai=lambda board: PASS))


def sign_up(client, name="alice"):
    return client.post("/auth/register", json={"username": name, "password": "long enough pw"})


def preflight(client, origin):
    headers = {"Origin": origin, "Access-Control-Request-Method": "POST"}
    return client.options("/games", headers=headers).headers.get("access-control-allow-origin")


def test_only_the_listed_sites_may_call_the_api():
    client = TestClient(create_app(origins=["https://go.example"]))
    assert preflight(client, "https://go.example") == "https://go.example"
    assert preflight(client, "https://evil.example") is None
    assert preflight(client, "http://localhost:5173") is None


def test_origins_come_from_a_comma_separated_setting():
    assert origins_from(" https://a.example/, https://b.example ,") == [
        "https://a.example",
        "https://b.example",
    ]
    assert "http://localhost:5173" in origins_from("")
    with pytest.raises(ValueError):
        origins_from("*")  # any site at all must never be the setting


@pytest.mark.parametrize("name", ["admin", "Weiqi_Zero", "moderator", "guest", "black"])
def test_names_that_could_pass_for_the_site_are_reserved(client, name):
    assert sign_up(client, name).status_code == 409


def test_a_bio_cannot_reorder_the_text_around_it(client):
    token = sign_up(client).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    client.put("/users/me/bio", json={"bio": "hi \u202eolleh\x00 there"}, headers=headers)
    assert client.get("/users/alice").json()["bio"] == "hi olleh there"


@pytest.mark.parametrize(
    "path, body, allowed",
    [
        ("/puzzles/p0001/hint", {"moves": []}, 120),
        ("/puzzles/p0001/try", {"moves": [[0, 0]]}, 120),
        ("/auth/login", {"username": "nobody", "password": "x"}, 5),
    ],
)
def test_costly_requests_are_limited(client, path, body, allowed):
    codes = [client.post(path, json=body).status_code for _ in range(allowed + 1)]
    assert 429 not in codes[:allowed]
    assert codes[allowed] == 429


def test_signing_in_over_and_over_is_limited(client):
    sign_up(client)
    body = {"username": "alice", "password": "long enough pw"}
    codes = [client.post("/auth/login", json=body).status_code for _ in range(31)]
    assert codes[:30] == [200] * 30 and codes[30] == 429


def test_a_failed_computer_move_leaves_the_game_as_it_was():
    broken = {"on": True}

    def ai(board):
        if broken["on"]:
            raise RuntimeError("engine died")
        return PASS

    client = TestClient(create_app(ai=ai), raise_server_exceptions=False)
    game = client.post("/games", json={"size": 9}).json()
    assert client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}).status_code == 500
    after = client.get(f"/games/{game['id']}").json()
    assert after["moves"] == [] and after["to_play"] == "black"
    broken["on"] = False
    assert client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}).status_code == 200


def test_only_a_few_computer_moves_are_thought_about_at_once():
    busy, most, lock = [0], [0], threading.Lock()

    def ai(board):
        with lock:
            busy[0] += 1
            most[0] = max(most[0], busy[0])
        time.sleep(0.05)
        with lock:
            busy[0] -= 1
        return PASS

    client = TestClient(create_app(ai=ai))
    games = [client.post("/games", json={"size": 9}).json()["id"] for _ in range(6)]

    def move(game_id):
        client.post(f"/games/{game_id}/move", json={"row": 0, "col": 0})

    threads = [threading.Thread(target=move, args=(g,)) for g in games]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert most[0] <= 2


def test_answers_ask_browsers_to_stay_on_https(client):
    assert "max-age" in client.get("/health").headers["strict-transport-security"]


def test_times_say_they_are_utc_so_browsers_show_the_local_day(client):
    token = sign_up(client).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    client.post("/games", json={"size": 9}, headers=headers)
    assert client.get("/users/alice").json()["joined"].endswith("+00:00")
    assert client.get("/users/me/games", headers=headers).json()[0]["created_at"].endswith("+00:00")


def test_the_built_page_allows_pictures_from_every_news_site():
    """The server only passes on a photo hosted by the feed's own site."""
    from pathlib import Path
    from urllib.parse import urlsplit

    from weiqi_zero.server.news import FEEDS

    policy = (Path(__file__).parent.parent / "web" / "vite.config.js").read_text()
    for feed in FEEDS.values():
        assert f"https://{urlsplit(feed).netloc}" in policy
