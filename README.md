# weiqi_zero

An AlphaZero style Go (weiqi) engine for a 9x9 board, trained entirely by self play.

> Work in progress. Week 1: board, groups, liberties and captures.

## Setup

```bash
git clone https://github.com/EmileeZ5/weiqi_zero.git
cd weiqi_zero
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
pytest
```

## Project layout

```text
weiqi_zero/
  engine/
    board.py       rules: stones, groups, liberties, captures
tests/
  test_board.py    week 1 tests
.github/workflows/
  ci.yml           runs ruff + pytest on every push and pull request
```

## Week 1 checklist

Make one GitHub issue per item, one branch per issue, and merge through a pull request.

- [ ] `neighbors`: the 2 to 4 adjacent points on the board
- [ ] `get_group`: flood fill to find connected same colour stones
- [ ] `liberties`: empty points next to a group
- [ ] `play`: place a stone, capture opponent groups with no liberties

Done when `pytest` shows all tests passing and CI is green.
