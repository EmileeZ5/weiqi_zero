"""Tests for playing with a trained network."""

import pytest

torch = pytest.importorskip("torch")

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import Board
from weiqi_zero.net import PolicyValueNet
from weiqi_zero.net_ai import ai_from_env, net_ai
from weiqi_zero.server.app import create_app, default_ai_from_env
from weiqi_zero.train import save_checkpoint


def tiny_net():
    return PolicyValueNet(channels=8, blocks=1)


def test_net_ai_returns_a_legal_move_and_leaves_the_board_alone():
    ai = net_ai(tiny_net(), simulations={5: 10})
    b = Board(5)
    before = b.grid.copy()
    assert ai(b) in b.legal_moves()
    assert (b.grid == before).all()


def test_net_ai_has_default_simulations_for_server_sizes():
    ai = net_ai(tiny_net())
    assert ai(Board(9)) in Board(9).legal_moves()


def test_ai_from_env_is_none_without_a_checkpoint():
    assert ai_from_env({}) is None


def test_ai_from_env_loads_the_checkpoint(tmp_path):
    path = tmp_path / "net.pt"
    save_checkpoint(tiny_net(), path, channels=8, blocks=1)
    ai = ai_from_env({"WEIQI_CHECKPOINT": str(path)})
    assert ai is not None
    assert ai(Board(9)) in Board(9).legal_moves()


def test_ai_from_env_complains_about_a_missing_file(tmp_path):
    with pytest.raises(FileNotFoundError):
        ai_from_env({"WEIQI_CHECKPOINT": str(tmp_path / "missing.pt")})


def test_server_replies_with_the_networks_move():
    client = TestClient(create_app(ai=net_ai(tiny_net(), simulations={9: 10})))
    game = client.post("/games", json={"size": 9}).json()
    response = client.post(f"/games/{game['id']}/move", json={"row": 4, "col": 4})
    assert response.status_code == 200
    state = response.json()
    # The human's stone is down; the network answered with a stone or a pass.
    assert sum(1 for row in state["board"] for v in row if v != 0) in (1, 2)


def test_server_uses_the_checkpoint_only_when_one_is_set(tmp_path, monkeypatch):
    monkeypatch.delenv("WEIQI_CHECKPOINT", raising=False)
    assert default_ai_from_env() is None
    path = tmp_path / "net.pt"
    save_checkpoint(tiny_net(), path, channels=8, blocks=1)
    monkeypatch.setenv("WEIQI_CHECKPOINT", str(path))
    assert default_ai_from_env() is not None


def test_server_uses_the_network_only_on_the_size_it_trained_on(monkeypatch):
    monkeypatch.setenv("WEIQI_CHECKPOINT", "net.pt")
    monkeypatch.setattr("weiqi_zero.net_ai.ai_from_env", lambda: lambda board: "network")
    monkeypatch.setattr("weiqi_zero.server.app.mcts_ai", lambda board: "search")
    ai = default_ai_from_env()
    assert [ai(Board(size)) for size in (9, 13, 19)] == ["network", "search", "search"]
