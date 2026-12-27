"""Tests for the game library: a searchable index of many game records."""

from fastapi.testclient import TestClient

from weiqi_zero.server.app import create_app
from weiqi_zero.server.library import build_library


def sgf(black, white, date, event, moves=";B[pd];W[dd]", result="B+R", komi="6.5"):
    return f"(;PB[{black}]PW[{white}]BR[9p]DT[{date}]EV[{event}]RE[{result}]KM[{komi}]{moves})"


def library(tmp_path):
    games = tmp_path / "games"
    (games / "Title").mkdir(parents=True)
    (games / "training").mkdir()
    (games / "Title" / "a.sgf").write_text(sgf("Go Seigen", "Kitani Minoru", "1939-09-28", "Jubango"))
    (games / "Title" / "b.sgf").write_text(sgf("Kitani Minoru", "Honinbo Shusai", "1938-06-26", "Retirement game", ";B[qd];W[dc]"))
    (games / "Title" / "c.sgf").write_text(sgf("Cho Hunhyun", "Nie Weiping", "1989-09-05", "Ing Cup", ";B[pp];W[dp]"))
    (games / "Title" / "copy.sgf").write_text(sgf("Go Seigen", "Kitani Minoru", "1939-09-28", "Jubango"))
    (games / "Title" / "broken.sgf").write_text("not a game")
    (games / "training" / "bot.sgf").write_text(sgf("bot", "bot", "2020-01-01", "training", ";B[aa]"))
    # The same game from another source, recorded a little further.
    long = "".join(f";{'BW'[n % 2]}[{chr(97 + n % 19)}{chr(97 + n // 19)}]" for n in range(100))
    (games / "Title" / "d.sgf").write_text(sgf("Lee Sedol", "AlphaGo", "2016-03-09", "Challenge match Tokyo Sprint", long[:90 * 6]))
    (games / "Title" / "e.sgf").write_text(sgf("Lee Sedol", "AlphaGo", "2016-03-09", "Challenge match Tokyo Sprint", long))
    # And once more, saved with the board mirrored.
    mirrored = "".join(f";{'BW'[n % 2]}[{chr(97 + 18 - n % 19)}{chr(97 + n // 19)}]" for n in range(100))
    (games / "Title" / "f.sgf").write_text(sgf("Lee Sedol", "AlphaGo", "2016-03-09", "", mirrored))
    database = tmp_path / "library.db"
    assert build_library(games, database) == 4  # no copies, broken files or training games
    return TestClient(create_app(library_path=database))


def names(client, **query):
    return [game["black"] for game in client.get("/library", params=query).json()["games"]]


def test_searches_by_player_event_and_years_oldest_first(tmp_path):
    client = library(tmp_path)
    assert names(client) == ["Kitani Minoru 9p", "Go Seigen 9p", "Cho Hunhyun 9p", "Lee Sedol 9p"]
    assert names(client, newest=True)[0] == "Lee Sedol 9p"
    assert client.get("/library", params={"player": "alphago"}).json()["games"][0]["moves"] == 100
    assert names(client, player="kitani") == ["Kitani Minoru 9p", "Go Seigen 9p"]  # either colour
    assert names(client, player="kitani", opponent="seigen") == ["Go Seigen 9p"]
    assert names(client, event="ing") == ["Cho Hunhyun 9p"]  # the start of a word, not "Sprint"
    assert names(client, since=1939, until=1980) == ["Go Seigen 9p"]
    assert names(client, player="%") == []  # not a wildcard


def test_opens_a_game_to_step_through(tmp_path):
    client = library(tmp_path)
    found = client.get("/library", params={"event": "Ing"}).json()
    assert found["total"] == 1 and found["pages"] == 1
    game = client.get(f"/library/{found['games'][0]['id']}").json()
    assert game["moves"][0]["point"] == [15, 15]
    assert game["komi"] == 6.5 and game["rules"] == ""
    assert client.get("/library/999999").status_code == 404


def test_without_an_index_the_library_is_empty(tmp_path):
    client = TestClient(create_app(library_path=tmp_path / "missing.db"))
    assert client.get("/library").json() == {"total": 0, "page": 1, "pages": 0, "games": []}
    assert client.get("/library/1").status_code == 404
