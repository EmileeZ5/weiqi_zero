"""The game clock, with a pretend watch."""

import sqlite3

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
    _, now, game, move = game_with_clock()
    now[0] += 500
    assert game["clock"]["running"] is None and move(2, 2)["clock"]["black"] == 60
    now[0] += 20
    state = move(6, 6)["clock"]
    assert state["white"] == 40 and state["black"] == 60 and state["running"] == "black"


def test_running_out_of_time_loses_the_game():
    web, now, game, move = game_with_clock()
    move(2, 2)
    now[0] += 61
    state = web.get(f"/games/{game['id']}").json()
    assert state["over"] and state["timed_out"] and state["winner"] == "black"
    late = move(6, 6)
    assert late["timed_out"] and late["board"][6][6] == 0


def test_a_move_inside_a_byo_yomi_period_gets_the_whole_period_back():
    _, now, _, move = game_with_clock(periods=3, period_seconds=30)
    assert move(2, 2)["clock"]["white"] == 150  # a minute, then 3 x 30 s
    now[0] += 70  # the main time and 10 s of the first period
    assert move(6, 6)["clock"]["white"] == 90
    move(3, 3)
    now[0] += 29
    assert move(5, 5)["clock"]["white"] == 90


def test_overrunning_a_period_uses_it_up_and_the_last_one_loses():
    web, now, game, move = game_with_clock(periods=3, period_seconds=30)
    move(2, 2)
    now[0] += 60 + 45  # one whole period and half of the next
    assert move(6, 6)["clock"]["white"] == 60
    move(3, 3)
    now[0] += 61
    state = web.get(f"/games/{game['id']}").json()
    assert state["timed_out"] and state["winner"] == "black"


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


def test_a_database_from_before_byo_yomi_still_takes_new_games(tmp_path):
    path = tmp_path / "old.db"
    create_app(database_url=f"sqlite:///{path}")
    old = sqlite3.connect(path)
    have = [row[1] for row in old.execute("PRAGMA table_info(games)")]
    if "increment" in have:
        old.execute("ALTER TABLE games DROP COLUMN increment")
    # How the old tables had it: required, with no default of its own.
    sql = old.execute("SELECT sql FROM sqlite_master WHERE name = 'games'").fetchone()[0]
    old.execute("DROP TABLE games")
    old.execute(sql.replace("(", "(increment INTEGER NOT NULL, ", 1))
    old.commit()
    old.close()
    web = TestClient(create_app(database_url=f"sqlite:///{path}"))
    assert web.post("/games", json={"mode": "local", "minutes": 10}).status_code == 201
