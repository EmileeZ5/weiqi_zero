"""Tests for the replay and puzzle endpoints."""

from fastapi.testclient import TestClient

from weiqi_zero.server.app import create_app
from weiqi_zero.server.study import RECORDS_DIR, load_records

GAME = "(;SZ[9]PB[Ann]BR[9p]PW[Bo];B[ba];W[aa];B[ab])"


def test_lists_and_serves_records_from_a_folder(tmp_path):
    (tmp_path / "classic.sgf").write_text(GAME)
    (tmp_path / "broken.sgf").write_text("not a game")
    client = TestClient(create_app(records_dir=tmp_path))
    assert [r["id"] for r in client.get("/records").json()] == ["classic"]
    replay = client.get("/records/classic").json()
    assert replay["black"] == "Ann 9p"
    assert replay["moves"][2]["captured"] == [[0, 0]]
    assert client.get("/records/nope").status_code == 404


def test_a_game_record_claims_no_counting_rules():
    # Saving an 1846 game must not label it as counted by modern Chinese rules.
    client = TestClient(create_app())
    assert client.get("/records/shusaku-126").json()["rules"] == ""


def test_replays_an_uploaded_file_and_rejects_junk():
    client = TestClient(create_app())
    assert client.post("/records/replay", json={"sgf": GAME}).status_code == 200
    assert client.post("/records/replay", json={"sgf": "junk"}).status_code == 422


def test_serves_puzzles_and_judges_an_answer():
    client = TestClient(create_app())
    data = client.get("/puzzles").json()
    assert data["daily"] in [p["id"] for p in data["puzzles"]]
    url = "/puzzles/first-atari/try"
    assert client.post(url, json={"moves": [[4, 5]]}).json()["status"] == "solved"
    assert client.post(url, json={"moves": [[0, 0]]}).json()["status"] == "wrong"
    assert client.post("/puzzles/nope/try", json={"moves": []}).status_code == 404


def test_every_game_in_the_library_replays():
    files = sorted(RECORDS_DIR.glob("*.sgf"))
    assert len(load_records()) == len(files) > 0
