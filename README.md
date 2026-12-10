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
- 39 tests, linted with ruff, run by GitHub Actions on every push and pull request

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
pip install -e ".[dev]"
pytest
ruff check .
```

## Project layout

```text
weiqi_zero/
  engine/
    board.py       rules: stones, groups, liberties, captures, suicide, ko
tests/
  test_board.py    tests for all of the above
.github/workflows/
  ci.yml           runs ruff + pytest on every push and pull request
```

## Roadmap

- [x] Board, groups, liberties, captures
- [x] Suicide and ko rules
- [ ] Scoring and game end
- [ ] Monte Carlo tree search (MCTS)
- [ ] Neural network (PyTorch)
- [ ] Self play and training loop
- [ ] Web UI (React)

## Notes

Simple ko only looks back one position. Longer repetition cycles (superko) are
not detected yet.

## License

MIT. See [LICENSE](LICENSE).
