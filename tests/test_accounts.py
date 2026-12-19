"""Tests for accounts, saved games, ratings and the leaderboard."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import PASS
from weiqi_zero.server.app import create_app
from weiqi_zero.server.db import AuthToken, User


def always_pass_ai(board):
    return PASS


@pytest.fixture
def client():
    return TestClient(create_app(ai=always_pass_ai))


def register(client, name="alice", password="long enough pw"):
    response = client.post("/auth/register", json={"username": name, "password": password})
    assert response.status_code == 201, response.text
    return response.json()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def new_game(client, token=None, **body):
    headers = auth(token) if token else {}
    response = client.post("/games", json=body, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def move(client, game_id, token=None, **body):
    headers = auth(token) if token else {}
    return client.post(f"/games/{game_id}/move", json=body, headers=headers)


def win_a_game(client, token):
    """Black plays one stone, the AI passes, black passes: black owns the board."""
    game = new_game(client, token)
    move(client, game["id"], token, row=4, col=4)
    return move(client, game["id"], token, is_pass=True).json()


def lose_a_game(client, token):
    """Black passes and the AI passes: white wins on komi."""
    game = new_game(client, token)
    return move(client, game["id"], token, is_pass=True).json()


# ---------------------------------------------------------------- accounts


def test_register_returns_a_token_that_works(client):
    data = register(client, "Alice")
    assert data["username"] == "alice"  # usernames are lower-cased
    me = client.get("/auth/me", headers=auth(data["token"]))
    assert me.status_code == 200
    assert me.json()["username"] == "alice"


def test_duplicate_username_is_409_even_with_different_case(client):
    register(client, "alice")
    response = client.post(
        "/auth/register", json={"username": "ALICE", "password": "another long pw"}
    )
    assert response.status_code == 409


@pytest.mark.parametrize("name", ["ab", "has space", "x" * 40, "bad!name"])
def test_bad_usernames_are_rejected(client, name):
    response = client.post("/auth/register", json={"username": name, "password": "long enough pw"})
    assert response.status_code == 422


def test_short_passwords_are_rejected(client):
    response = client.post("/auth/register", json={"username": "alice", "password": "short"})
    assert response.status_code == 422


def test_login_with_the_right_password(client):
    register(client, "alice", "long enough pw")
    response = client.post("/auth/login", json={"username": "Alice", "password": "long enough pw"})
    assert response.status_code == 200
    assert response.json()["token"]


def test_login_with_a_wrong_password_or_unknown_user_is_401(client):
    register(client, "alice", "long enough pw")
    wrong = client.post("/auth/login", json={"username": "alice", "password": "nope nope nope"})
    unknown = client.post("/auth/login", json={"username": "bob", "password": "long enough pw"})
    assert wrong.status_code == 401
    assert unknown.status_code == 401
    assert wrong.json() == unknown.json()  # does not reveal which one was wrong


def test_me_needs_a_valid_token(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers=auth("garbage")).status_code == 401


def test_logout_invalidates_the_token(client):
    token = register(client)["token"]
    assert client.post("/auth/logout", headers=auth(token)).status_code == 204
    assert client.get("/auth/me", headers=auth(token)).status_code == 401


def test_passwords_and_tokens_are_not_stored_in_plain_text(client):
    token = register(client, "alice", "long enough pw")["token"]
    with client.app.state.sessions() as db:
        user = db.query(User).one()
        assert user.password_hash != "long enough pw"
        assert "long enough pw" not in user.password_hash
        assert token not in {row.token_hash for row in db.query(AuthToken).all()}


# ------------------------------------------------------------ rated games


def test_new_user_starts_at_1200(client):
    token = register(client)["token"]
    me = client.get("/auth/me", headers=auth(token)).json()
    assert me["ratings"]["9"] == 1200


def test_winning_a_game_raises_the_rating(client):
    token = register(client)["token"]
    state = win_a_game(client, token)
    assert state["over"] and state["winner"] == "black"
    assert state["rated"] is True
    assert state["rating_change"] > 0
    me = client.get("/auth/me", headers=auth(token)).json()
    assert me["ratings"]["9"] > 1200


def test_losing_a_game_lowers_the_rating(client):
    token = register(client)["token"]
    state = lose_a_game(client, token)
    assert state["winner"] == "white"
    assert state["rating_change"] < 0
    assert client.get("/auth/me", headers=auth(token)).json()["ratings"]["9"] < 1200


def test_a_finished_game_is_rated_only_once(client):
    token = register(client)["token"]
    state = lose_a_game(client, token)
    rating = client.get("/auth/me", headers=auth(token)).json()["ratings"]["9"]
    assert move(client, state["id"], token, row=0, col=0).status_code == 409
    client.get(f"/games/{state['id']}", headers=auth(token))
    assert client.get("/auth/me", headers=auth(token)).json()["ratings"]["9"] == rating


def test_ratings_are_kept_separately_for_each_board_size(client):
    token = register(client)["token"]
    game = new_game(client, token, size=13)
    move(client, game["id"], token, is_pass=True)
    ratings = client.get("/auth/me", headers=auth(token)).json()["ratings"]
    assert ratings["13"] < 1200
    assert ratings["9"] == 1200


def test_guest_games_are_unrated(client):
    game = new_game(client)
    state = move(client, game["id"], is_pass=True).json()
    assert state["over"] is True
    assert state["rated"] is False
    assert state["rating_change"] is None


# ----------------------------------------------------------------- ownership


def test_only_the_owner_can_play_a_users_game(client):
    alice = register(client, "alice")["token"]
    bob = register(client, "bobby")["token"]
    game = new_game(client, alice)
    assert move(client, game["id"], bob, row=0, col=0).status_code == 403
    assert move(client, game["id"], None, row=0, col=0).status_code == 401
    assert client.get(f"/games/{game['id']}", headers=auth(bob)).status_code == 403
    assert move(client, game["id"], alice, row=0, col=0).status_code == 200


def test_a_bad_token_on_a_request_is_401_not_a_guest_game(client):
    response = client.post("/games", json={}, headers=auth("garbage"))
    assert response.status_code == 401


# ------------------------------------------------------------ saved games


def test_games_survive_a_server_restart(tmp_path):
    url = f"sqlite:///{tmp_path / 'weiqi.db'}"
    first = TestClient(create_app(ai=always_pass_ai, database_url=url))
    token = register(first)["token"]
    game = new_game(first, token)
    move(first, game["id"], token, row=4, col=4)
    before = first.get(f"/games/{game['id']}", headers=auth(token)).json()

    second = TestClient(create_app(ai=always_pass_ai, database_url=url))  # "restart"
    after = second.get(f"/games/{game['id']}", headers=auth(token))
    assert after.status_code == 200
    assert after.json()["board"] == before["board"]
    assert after.json()["to_play"] == before["to_play"]
    # and the game can be continued
    assert move(second, game["id"], token, is_pass=True).json()["over"] is True


def test_my_games_lists_my_games_newest_first(client):
    token = register(client)["token"]
    lose_a_game(client, token)
    win_a_game(client, token)
    games = client.get("/users/me/games", headers=auth(token)).json()
    assert [g["winner"] for g in games] == ["black", "white"]
    assert all(g["over"] for g in games)
    assert client.get("/users/me/games").status_code == 401


# --------------------------------------------------------------- leaderboard


def test_leaderboard_is_sorted_by_rating_and_per_size(client):
    winner = register(client, "winner")["token"]
    loser = register(client, "loser")["token"]
    win_a_game(client, winner)
    lose_a_game(client, loser)
    board = client.get("/leaderboard", params={"size": 9}).json()
    assert [row["username"] for row in board] == ["winner", "loser"]
    assert [row["rank"] for row in board] == [1, 2]
    assert board[0]["rating"] > board[1]["rating"]
    assert board[0]["games"] == 1
    assert client.get("/leaderboard", params={"size": 13}).json() == []


def test_leaderboard_rejects_other_sizes_and_defaults_to_9(client):
    assert client.get("/leaderboard", params={"size": 7}).status_code == 422
    assert client.get("/leaderboard").status_code == 200


def test_ai_rating_per_size_sets_the_rating_change():
    """Both sides pass on an empty board, so White wins on komi and the human loses.
    Losing to a stronger AI should cost less than losing to a weaker one."""
    changes = {}
    for ai_rating in (800.0, 1600.0):
        app = create_app(ai=always_pass_ai, ai_ratings={9: ai_rating, 13: 1000.0, 19: 1000.0})
        c = TestClient(app)
        token = register(c)["token"]
        game = new_game(c, token, size=9)
        state = move(c, game["id"], token, is_pass=True).json()
        assert state["over"] and state["winner"] == "white"
        changes[ai_rating] = state["rating_change"]
    assert changes[1600.0] > changes[800.0]  # less negative


# --------------------------------------------------------------- hardening


def wrong_login(client, name="alice"):
    return client.post("/auth/login", json={"username": name, "password": "wrong wrong wrong"})


def test_too_many_wrong_passwords_lock_login_for_a_while(client):
    register(client, "alice", "long enough pw")
    statuses = [wrong_login(client).status_code for _ in range(5)]
    assert statuses == [401] * 5
    locked = wrong_login(client)
    assert locked.status_code == 429
    assert int(locked.headers["Retry-After"]) > 0
    # Even the right password is refused while locked.
    good = client.post("/auth/login", json={"username": "alice", "password": "long enough pw"})
    assert good.status_code == 429


def test_a_successful_login_clears_the_failure_count(client):
    register(client, "alice", "long enough pw")
    for _ in range(4):
        wrong_login(client)
    ok = client.post("/auth/login", json={"username": "alice", "password": "long enough pw"})
    assert ok.status_code == 200
    for _ in range(4):
        assert wrong_login(client).status_code == 401


def test_locking_one_username_does_not_lock_another(client):
    register(client, "alice", "long enough pw")
    register(client, "bob", "long enough pw")
    for _ in range(5):
        wrong_login(client, "alice")
    assert wrong_login(client, "alice").status_code == 429
    bob = client.post("/auth/login", json={"username": "bob", "password": "long enough pw"})
    assert bob.status_code == 200


def test_expired_tokens_stop_working_and_are_removed():
    from datetime import timedelta

    c = TestClient(create_app(ai=always_pass_ai, token_lifetime=timedelta(0)))
    token = register(c)["token"]
    assert c.get("/auth/me", headers=auth(token)).status_code == 401
    with c.app.state.sessions() as db:
        assert db.query(AuthToken).count() == 0


def test_fresh_tokens_work(client):
    token = register(client)["token"]
    assert client.get("/auth/me", headers=auth(token)).status_code == 200


def test_logging_in_again_clears_that_users_expired_tokens():
    from datetime import timedelta

    c = TestClient(create_app(ai=always_pass_ai, token_lifetime=timedelta(0)))
    register(c, "alice", "long enough pw")
    c.post("/auth/login", json={"username": "alice", "password": "long enough pw"})
    with c.app.state.sessions() as db:
        assert db.query(AuthToken).count() == 1  # only the newest one is left
