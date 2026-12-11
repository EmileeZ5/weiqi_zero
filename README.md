# weiqi_zero

[![CI](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml/badge.svg)](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml)

An AlphaZero style Go (weiqi) engine for a 9x9 board, trained entirely by self play.
Built in Python as a learning project, one small tested piece at a time.

> **Status: work in progress.** The rules engine is done. Search, the neural
> network and self play training are next.

## What works so far

- A 9x9 board stored as a NumPy grid (`EMPTY = 0`, `BLACK = 1`, `WHITE = -1`)
- Groups (flood fill), liberties and captures
- Legal move checking: occupied or off-board points, **suicide**, and **simple ko**
- A rejected move always leaves the board unchanged
- Passing, game end after two passes, and area scoring with komi 7.5
- Boards of any size (9, 13 and 19 are used by the server)
- Monte Carlo tree search with random playouts (`weiqi_zero/mcts.py`)
- A FastAPI server to play against the engine (`weiqi_zero/server/app.py`)
- A React web app to play in the browser on 9x9, 13x13 or 19x19 (`web/`)
- Tested and linted with ruff, run by GitHub Actions on every push and pull request

## Example

Points are `(row, col)` tuples with `(0, 0)` in the top left.

```python
from weiqi_zero.engine.board import Board, BLACK, WHITE

board = Board.from_string("""
    . X O .
    X O . O
    . X O .
    . . . .
""")

board.play((1, 2), BLACK)   # captures the white stone at (1, 1), returns 1
board.play((1, 1), WHITE)   # ValueError: would recreate the previous position (ko)
```

## Setup

```bash
git clone https://github.com/EmileeZ5/weiqi_zero.git
cd weiqi_zero
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev,server]"
pytest
ruff check .
```

## Run the server

```bash
uvicorn weiqi_zero.server.app:app --reload
```

Then open http://127.0.0.1:8000/docs for interactive API docs. Games are kept
in memory, so they are lost when the server restarts.

| Request | What it does |
|---|---|
| `POST /games` with `{"size": 9, "color": "black"}` | start a game (size 9, 13 or 19; `color` is yours) |
| `GET /games/{id}` | current board, whose turn it is, score, winner if over |
| `POST /games/{id}/move` with `{"row": 3, "col": 4}` or `{"is_pass": true}` | play a move; the reply includes the AI's answer |

## Run the web app

Start the server above, then in a second terminal (needs Node 20 or newer):

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. To point it at another server, set `VITE_API_URL`.
Run the web tests with `npm test`.

## Project layout

```text
weiqi_zero/
  engine/
    board.py       rules: stones, groups, liberties, captures, suicide, ko, scoring
  mcts.py          Monte Carlo tree search
  server/
    app.py         FastAPI server
web/               React app (Vite): board, setup screen, API client
tests/
  test_board.py    rules tests
  test_mcts.py     search tests
  test_server.py   API tests
.github/workflows/
  ci.yml           runs ruff + pytest on every push and pull request
```

## Roadmap

- [x] Board, groups, liberties, captures
- [x] Suicide and ko rules
- [x] Scoring and game end
- [x] Monte Carlo tree search (MCTS)
- [x] Backend API (FastAPI)
- [ ] Neural network (PyTorch)
- [ ] Self play and training loop
- [x] Web UI (React): play against the engine
- [ ] Accounts, database and ranking

## Notes

Simple ko only looks back one position. Longer repetition cycles (superko) are
not detected yet.

## License

MIT. See [LICENSE](LICENSE).
