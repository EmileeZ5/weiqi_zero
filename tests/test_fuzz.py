"""Many random games and junk requests: the server must answer, never crash."""

import random

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app
from weiqi_zero.server.security import Limits


class NoLimits(Limits):
    def wait(self, rule, client):
        return 0


def random_ai(board):
    free = [(r, c) for r in range(board.size) for c in range(board.size) if board.grid[r, c] == 0]
    random.shuffle(free)
    for point in free[:20]:
        try:
            board.copy().play(point, board.to_play)
        except ValueError:
            continue
        return point
    return PASS


@pytest.mark.parametrize("seed", range(12))
def test_random_games_in_every_mode(seed):
    random.seed(seed)
    client = TestClient(create_app(ai=random_ai, limits=NoLimits()))
    mode = ("local", "ai", "online")[seed % 3]
    size = (9, 13, 19, 9)[seed % 4]
    body = {
        "size": size,
        "mode": mode,
        "color": random.choice(["black", "white"]),
        "scoring": random.choice(["chinese", "japanese"]),
        "score_check": random.random() < 0.7,
        "minutes": random.choice([None, 1, 30]),
    }
    game = client.post("/games", json=body)
    assert game.status_code == 201
    state = game.json()
    url = f"/games/{state['id']}"
    seats = {}
    if mode == "online":
        seats[body["color"]] = state["seat_token"]
        joined = client.post(f"{url}/join").json()
        seats[joined["you"]] = joined["seat_token"]
    for _ in range(120):
        headers = {"X-Seat-Token": seats.get(state["to_play"], "")} if seats else {}
        if random.random() < 0.05:
            move = {"is_pass": True}
        else:
            move = {"row": random.randrange(-2, size + 2), "col": random.randrange(-2, size + 2)}
        answer = client.post(f"{url}/move", json=move, headers=headers)
        assert answer.status_code in (200, 400, 409), answer.text
        if answer.status_code == 200:
            state = answer.json()
        if state["over"]:
            break
    if not state["over"]:
        headers = {"X-Seat-Token": seats.get("black", "")} if seats else {}
        state = client.post(f"{url}/resign", headers=headers).json()
    assert state["over"] and state["winner"] in ("black", "white")
    replay = client.get(f"{url}/replay")
    assert replay.status_code == 200
    assert len(replay.json()["moves"]) == len(state["moves"])


JUNK = [None, 0, -1, 10**30, 1.5, "", "x" * 5000, "../..", "' OR 1=1 --", [], [[]], {}, True]


def test_junk_never_causes_a_server_error():
    random.seed(7)
    client = TestClient(create_app(ai=random_ai, limits=NoLimits()), raise_server_exceptions=False)
    game = client.post("/games", json={"size": 9}).json()["id"]
    paths = [
        "/games", f"/games/{game}/move", f"/games/{game}/join", f"/games/{game}/resign",
        "/auth/register", "/auth/login", "/records/replay", "/puzzles/p0001/try",
        "/puzzles/p0001/hint", "/puzzles/nope/try", "/games/nope/move",
    ]
    keys = ["size", "color", "mode", "row", "col", "is_pass", "username", "password", "sgf",
            "moves", "komi", "minutes", "level", "black_setup", "rules"]
    for _ in range(700):
        body = {k: random.choice(JUNK) for k in random.sample(keys, random.randrange(4))}
        path = random.choice(paths)
        answer = client.post(path, json=body)
        assert answer.status_code < 500, (path, body, answer.status_code)
    for path in ["/users?q=%25", "/users/%00", "/leaderboard?size=abc", "/leaderboard?limit=-1",
                 "/games/%00", "/games/" + "a" * 4000, "/records/..%2F..", "/users/me/games"]:
        assert client.get(path).status_code < 500, path
    for header in ["Bearer", "Basic abc", "Bearer " + "a" * 10000, "Bearer é".encode()]:
        assert client.get("/auth/me", headers={"Authorization": header}).status_code == 401
