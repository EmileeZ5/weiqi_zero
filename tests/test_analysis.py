import pytest
from fastapi.testclient import TestClient

from weiqi_zero.katago import KataGo
from weiqi_zero.server.app import create_app
from weiqi_zero.server.study import replay_view

GAME = {"size": 9, "komi": 6.5, "moves": [{"color": "black", "point": [4, 4]}, {"color": "white", "point": None}]}


def test_asks_katago_for_the_lead_after_each_move():
    sent = []
    answers = iter(["-2.5", "3.0"])  # KataGo speaks of White's lead

    def send(line):
        sent.append(line)
        return f"whiteWin 0.5\nwhiteLead {next(answers)}\n" if line == "kata-raw-nn 0" else ""

    leads = KataGo(send).leads(9, [(2, 2)], [], [("black", (4, 4)), ("white", None)], 6.5)

    assert leads == [2.5, -3.0]
    assert "komi 6.5" in sent
    assert "set_position B C7" in sent
    assert [line for line in sent if line.startswith("play")] == ["play B E5", "play W pass"]


def test_analyses_a_game_once_and_remembers_it():
    calls = []

    def analyst(size, black_setup, white_setup, moves, komi):
        calls.append((size, moves, komi))
        return [1.0, -2.0]

    client = TestClient(create_app(analyst=analyst))
    for _ in range(2):
        assert client.post("/analysis/leads", json=GAME).json() == {"leads": [1.0, -2.0]}
    assert calls == [(9, [("black", (4, 4)), ("white", None)], 6.5)]


def test_says_so_when_there_is_no_analyst():
    response = TestClient(create_app()).post("/analysis/leads", json=GAME)
    assert response.status_code == 501


@pytest.mark.parametrize("wrong", [
    {"size": 25},
    {"moves": []},
    {"moves": [{"color": "black", "point": [9, 0]}]},
    {"moves": [{"color": "black", "point": None}] * 501},
    {"komi": 500},
])
def test_refuses_nonsense(wrong):
    client = TestClient(create_app(analyst=lambda *a: [0.0]))
    assert client.post("/analysis/leads", json={**GAME, **wrong}).status_code == 422


def test_a_refused_move_is_reported_not_crashed():
    def analyst(*a):
        raise RuntimeError("KataGo refused 'play B E5'")

    response = TestClient(create_app(analyst=analyst)).post("/analysis/leads", json=GAME)
    assert response.status_code == 422


@pytest.mark.parametrize("written, komi", [("KM[7.5]", 7.5), ("KM[0]", 0.0), ("KM[3.75]", 7.5), ("KM[375]", None), ("", None)])
def test_reads_the_komi_from_a_game_file(written, komi):
    assert replay_view(f"(;GM[1]SZ[9]{written};B[ee])").komi == komi


def searcher(*answers):
    """A stand-in KataGo: each search gives the next (move, Black's lead)."""
    sent, found = [], iter(answers)

    def send(line):
        sent.append(line)
        if line.startswith("kata-search_analyze"):
            move, lead = next(found)
            return (f"\ninfo move A1 visits 2 scoreLead -50.0 order 1 pv A1 info move {move} visits 9 "
                    f"scoreLead {lead} order 0 pv {move}\nplay {move}")
        return ""

    return KataGo(send), sent


def test_says_what_was_better_and_what_the_move_cost():
    katago, sent = searcher(("C3", 4.0), ("D4", -6.0))
    moves = [("black", (4, 4)), ("white", (2, 2)), ("black", (0, 0))]

    found = katago.review_move(9, [], [], moves, 6.5)

    assert found == ((6, 2), 10.0)  # C3, and Black gave away ten points
    assert [line for line in sent if line.startswith(("play", "kata-search"))] == [
        "play B E5", "play W C7", "kata-search_analyze B", "play B A9", "kata-search_analyze W",
    ]


def test_a_move_katago_agrees_with_costs_nothing():
    katago, _ = searcher(("E5", 1.0))
    assert katago.review_move(9, [], [], [("black", (4, 4))], 6.5) == ((4, 4), 0.0)


def test_whites_loss_is_measured_from_whites_side():
    katago, _ = searcher(("pass", -3.0), ("C3", 2.0))
    moves = [("black", (4, 4)), ("white", (2, 2))]
    assert katago.review_move(9, [], [], moves, 6.5) == (None, 5.0)


def test_reviews_one_move_once():
    calls = []

    def reviewer(size, black_setup, white_setup, moves, komi):
        calls.append(moves)
        return (2, 3), 7.5

    client = TestClient(create_app(reviewer=reviewer))
    for _ in range(2):
        assert client.post("/analysis/move", json={**GAME, "move": 1}).json() == {"best": [2, 3], "loss": 7.5}
    assert calls == [[("black", (4, 4))]]  # only the game as far as that move


def test_a_move_the_game_never_had_cannot_be_reviewed():
    client = TestClient(create_app(reviewer=lambda *a: (None, 0.0)))
    assert client.post("/analysis/move", json={**GAME, "move": 3}).status_code == 422
    assert TestClient(create_app()).post("/analysis/move", json={**GAME, "move": 1}).status_code == 501
