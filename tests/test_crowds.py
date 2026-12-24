"""Many people at once: nothing scarce may be held while the computer thinks."""

import threading

import pytest
from fastapi.testclient import TestClient

from weiqi_zero import katago
from weiqi_zero.server.app import create_app
from weiqi_zero.server.db import make_engine


def first_empty(board):
    return next(m for m in board.legal_moves() if m is not None)


def file_app(tmp_path, ai, **options):
    app = create_app(ai=ai, database_url=f"sqlite:///{tmp_path}/crowd.db", **options)
    return app, TestClient(app)


def test_no_database_connection_is_held_while_the_computer_thinks(tmp_path):
    held = []

    def ai(board):
        held.append(app.state.sessions.kw["bind"].pool.checkedout())
        return first_empty(board)

    app, client = file_app(tmp_path, ai)
    token = client.post(
        "/auth/register", json={"username": "crowd", "password": "stone-river-42"}
    ).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    game = client.post("/games", json={"color": "white"}, headers=headers).json()
    client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}, headers=headers)

    assert held == [0, 0]


def test_a_full_queue_is_turned_away_at_once_and_the_move_can_be_retried(tmp_path):
    thinking, carry_on = threading.Event(), threading.Event()

    def ai(board):
        thinking.set()
        assert carry_on.wait(5)
        return first_empty(board)

    _, client = file_app(tmp_path, ai, ai_queue=0, ai_at_once=1)
    first = client.post("/games").json()
    second = client.post("/games").json()
    move = {"row": 4, "col": 4}
    slow = threading.Thread(target=client.post, args=(f"/games/{first['id']}/move",), kwargs={"json": move})
    slow.start()
    assert thinking.wait(5)

    busy = client.post(f"/games/{second['id']}/move", json=move)
    carry_on.set()
    slow.join(5)

    assert busy.status_code == 503
    assert busy.headers["retry-after"]
    assert client.get(f"/games/{second['id']}").json()["moves"] == []
    assert client.post(f"/games/{second['id']}/move", json=move).status_code == 200


def test_a_database_file_lets_people_read_while_one_writes(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path}/wal.db")
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"


def test_each_board_size_gets_its_own_katago():
    started = []

    def start():
        heard = []
        started.append(heard)
        return lambda line: heard.append(line) or ""

    send = katago.PerSize(start)
    for line in ("boardsize 9", "clear_board", "boardsize 19", "komi 7.5", "boardsize 9", "genmove B"):
        send(line)

    assert started == [["boardsize 9", "clear_board", "boardsize 9", "genmove B"], ["boardsize 19", "komi 7.5"]]


def test_a_katago_that_stops_answering_is_given_up_on():
    silent = katago.Process(["sleep", "30"], patience=0.2)
    with pytest.raises(RuntimeError):
        silent("name")
    silent.close()
