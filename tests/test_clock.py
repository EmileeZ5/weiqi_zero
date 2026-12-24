"""The game clock, with a pretend watch."""

from fastapi.testclient import TestClient

from weiqi_zero.server.app import create_app


def game_with_clock(**extra):
    now = [1000.0]
    web = TestClient(create_app(timer=lambda: now[0]))
    game = web.post("/games", json={"mode": "local", "minutes": 1, **extra}).json()

    def move(row, col):
        return web.post(f"/games/{game['id']}/move", json={"row": row, "col": col}).json()

    return web, now, game, move


def test_clocks_wait_for_the_first_move_then_charge_the_player_to_move():
    _, now, game, move = game_with_clock(increment=5)
    now[0] += 500
    assert game["clock"]["running"] is None and move(2, 2)["clock"]["black"] == 60
    now[0] += 20
    state = move(6, 6)["clock"]
    assert state["white"] == 45 and state["black"] == 60 and state["running"] == "black"


def test_running_out_of_time_loses_the_game():
    web, now, game, move = game_with_clock()
    move(2, 2)
    now[0] += 61
    state = web.get(f"/games/{game['id']}").json()
    assert state["over"] and state["timed_out"] and state["winner"] == "black"
    late = move(6, 6)
    assert late["timed_out"] and late["board"][6][6] == 0


def test_a_game_without_minutes_has_no_clock():
    web = TestClient(create_app())
    assert web.post("/games", json={"mode": "local"}).json()["clock"] is None
    assert web.post("/games", json={"minutes": 100000}).status_code == 422


def test_the_game_lists_its_moves_so_players_can_look_back():
    web = TestClient(create_app())
    game = web.post("/games", json={"mode": "local"}).json()
    web.post(f"/games/{game['id']}/move", json={"row": 2, "col": 3})
    state = web.post(f"/games/{game['id']}/move", json={"is_pass": True}).json()
    assert state["moves"] == [[2, 3], None]
