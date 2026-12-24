"""Game review, with a pretend engine."""

from fastapi.testclient import TestClient

from weiqi_zero.engine.board import BLACK, PASS, WHITE
from weiqi_zero.server.analysis import Position, from_gtp, judge, to_gtp
from weiqi_zero.server.app import create_app


def position(lead, best=(4, 4)):
    return Position(winrate=0.5, lead=lead, best=best)


def test_board_points_become_go_coordinates_and_back():
    assert to_gtp((0, 8), 9) == "J9"
    assert from_gtp("J9", 9) == (0, 8)
    assert to_gtp(PASS, 9) == "pass" and from_gtp("pass", 9) is None


def test_moves_are_judged_from_the_movers_side():
    moves = [(BLACK, (4, 4)), (WHITE, (0, 0)), (BLACK, (1, 1))]
    review = judge(moves, [position(0), position(0, (2, 2)), position(12), position(9)])
    assert [v.label for v in review.verdicts] == ["best", "blunder", "inaccuracy"]
    assert review.white.counts == {"blunder": 1} and review.white.accuracy < 40
    assert review.black.accuracy > 85


def engine(size, moves, black_setup, white_setup, rules):
    return [position(0) for _ in range(len(moves) + 1)]


def body(*points):
    colors = ["black", "white"]
    return {"size": 9, "moves": [{"color": colors[i % 2], "point": p} for i, p in enumerate(points)]}


def test_analysis_needs_an_engine_and_a_legal_game():
    plain = TestClient(create_app())
    assert plain.get("/analysis").json() == {"available": False}
    assert plain.post("/analysis", json=body([4, 4])).status_code == 503
    web = TestClient(create_app(analyser=engine))
    assert len(web.post("/analysis", json=body([4, 4], None)).json()["positions"]) == 3
    assert web.post("/analysis", json=body([4, 4], [4, 4])).status_code == 422
    assert web.post("/analysis", json=body([-1, 0])).status_code == 422


def test_only_a_finished_game_can_be_replayed():
    web = TestClient(create_app(ai=lambda board: PASS))
    game = web.post("/games", json={"size": 9, "mode": "local"}).json()["id"]
    web.post(f"/games/{game}/move", json={"row": 2, "col": 2})
    assert web.get(f"/games/{game}/replay").status_code == 409
    web.post(f"/games/{game}/resign")
    assert web.get(f"/games/{game}/replay").json()["moves"][0]["point"] == [2, 2]
