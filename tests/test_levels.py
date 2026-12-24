"""The computer's difficulty levels."""

import pytest
from fastapi.testclient import TestClient

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.server.app import answer_a_pass, create_app


def player(row, col):
    return lambda board: (row, col)


@pytest.fixture
def client():
    levels = {"easy": player(0, 0), "medium": player(1, 1), "hard": player(2, 2)}
    return TestClient(create_app(levels=levels))


@pytest.mark.parametrize("level, point", [("easy", (0, 0)), ("medium", (1, 1)), ("hard", (2, 2))])
def test_the_chosen_level_answers(client, level, point):
    game = client.post("/games", json={"size": 9, "level": level}).json()
    assert game["level"] == level
    move = {"row": 4, "col": 4}
    reply = client.post(f"/games/{game['id']}/move", json=move).json()
    assert (reply["ai_move"]["row"], reply["ai_move"]["col"]) == point


def test_medium_is_the_usual_level_and_others_are_refused(client):
    assert client.post("/games", json={"size": 9}).json()["level"] == "medium"
    assert client.post("/games", json={"size": 9, "level": "god"}).status_code == 422


def test_beating_an_easy_computer_earns_less_than_beating_a_hard_one(client):
    def gain(level, name):
        body = {"username": name, "password": "long enough pw"}
        token = client.post("/auth/register", json=body).json()["token"]
        headers = {"Authorization": f"Bearer {token}"}
        game = client.post("/games", json={"size": 9, "level": level}, headers=headers).json()
        client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4}, headers=headers)
        done = client.post(f"/games/{game['id']}/resign", headers=headers).json()
        return done["rating_change"]

    # Both games are lost: losing to the easy computer costs more.
    assert gain("easy", "amy") < gain("hard", "bob")


def filled(colour):
    board = Board(9)
    for col in range(9):
        board.grid[3:6, col] = colour
    board.to_play = WHITE
    board.passes = 1
    return board


def test_the_computer_passes_back_when_passing_wins():
    keeps_playing = answer_a_pass(player(0, 0))
    assert keeps_playing(filled(WHITE)) is PASS  # it owns the board
    assert keeps_playing(filled(BLACK)) == (0, 0)  # it is behind: play on
    early = Board(9)
    early.passes = 1
    early.to_play = WHITE
    assert keeps_playing(early) == (0, 0)  # an empty board is not a finished game
