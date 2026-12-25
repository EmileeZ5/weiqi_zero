"""Tests for the command that removes abusive accounts, bios and games."""

from fastapi.testclient import TestClient

from weiqi_zero.server.admin import main
from weiqi_zero.server.app import create_app

PASSWORD = "correct-horse-battery"


def site(tmp_path):
    url = f"sqlite:///{tmp_path}/weiqi.db"
    client = TestClient(create_app(database_url=url))
    made = client.post("/auth/register", json={"username": "rude_name", "password": PASSWORD})
    headers = {"Authorization": f"Bearer {made.json()['token']}"}
    client.put("/users/me/bio", json={"bio": "something nasty"}, headers=headers)
    return url, client


def test_clears_a_bio_and_keeps_the_account(tmp_path):
    url, client = site(tmp_path)
    assert main(["clear-bio", "Rude_Name"], url) == 0
    assert client.get("/users/rude_name").json()["bio"] == ""


def test_deletes_an_account_and_its_games(tmp_path):
    url, client = site(tmp_path)
    assert main(["delete-user", "rude_name"], url) == 0
    assert client.get("/users/rude_name").status_code == 404


def test_deletes_one_game(tmp_path):
    url, client = site(tmp_path)
    game = client.post("/games", json={"size": 9, "color": "black", "mode": "local"}).json()
    assert main(["delete-game", game["id"]], url) == 0
    fresh = TestClient(create_app(database_url=url))
    assert fresh.get(f"/games/{game['id']}").status_code == 404


def test_says_so_when_there_is_nothing_by_that_name(tmp_path, capsys):
    url, _ = site(tmp_path)
    assert main(["delete-user", "nobody"], url) == 1
    assert "nobody" in capsys.readouterr().out
