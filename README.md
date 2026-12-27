# weiqi_zero

[![CI](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml/badge.svg)](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A full-stack web platform for Go (weiqi), built from the rules up: a game engine, an
AlphaZero-style network trained by self-play, a life-and-death solver, and a React and FastAPI
site to play on.

![Home page](docs/screenshots/home.jpg)

## Highlights

- **Self-play learning.** A policy and value network, trained only on its own games, guides a
  Monte Carlo tree search. After 200 training rounds it beat the unguided search 29 to 11 on 9x9,
  a gap of roughly 170 Elo.
- **Exhaustive solver.** A life-and-death search on bitboards, using Benson's algorithm, checks
  the answers to the site's problems, including adaptations from the *Gokyo Shumyo* (1822).
- **Load tested.** Simulating 200 players exposed database pool exhaustion while the computer was
  thinking. Connections are now released first, and a bounded queue turns away excess load.
- **Secure by default.** Argon2 password hashing, hashed session tokens, rate and size limits, and
  security headers.
- **Tested.** More than 500 backend and frontend tests, run with linting in CI.

## Features

- **Play** on 9x9, 13x13 or 19x19: on one screen, online by invite link, or against the computer,
  with clocks and Chinese or Japanese scoring.
- **Learn** through ten interactive lessons.
- **Practise** on 252 solver-verified life-and-death problems.
- **Review** games with replays, shareable links and SGF export.
- Accounts, player profiles, light and dark themes, and English, Chinese, Japanese and Korean.

| Game | Scoring |
|---|---|
| ![19x19 game with move list](docs/screenshots/game.jpg) | ![Final score with territory marked](docs/screenshots/count.jpg) |
| **Lessons** | **Problems** |
| ![Lesson on liberties](docs/screenshots/learn.jpg) | ![Problem library](docs/screenshots/puzzle.jpg) |

![Mobile layout](docs/screenshots/phone.jpg)

## Architecture

| Layer | Technology |
|---|---|
| Web client | React, Vite, three.js |
| API | FastAPI, SQLAlchemy, SQLite |
| Engine and search | Python, NumPy |
| Neural network | PyTorch |
| Optional opponent | [KataGo](https://github.com/lightvector/KataGo), over GTP |

```mermaid
flowchart LR
    web[React client] -->|HTTP and JSON| api[FastAPI server]
    api --> db[(SQLite)]
    api --> engine[Rules engine]
    api --> player[Computer player]
    player --> search[Tree search and own network]
    player --> katago[KataGo, optional]
    train[Self-play training] --> search
```

## Getting started

Requires Python 3.11+ and Node 20+.

```bash
git clone https://github.com/EmileeZ5/weiqi_zero.git
cd weiqi_zero
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev,server,ml]"
uvicorn weiqi_zero.server.app:app --reload
```

In a second terminal:

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. Run tests with `pytest` and `npm test`.

See the [server reference](docs/server.md) for the API and configuration.

## Game library

The Games tab can search a large library of game records. The records are not
in this repository: build the index from any folder of `.sgf` files, for example
[Andries Brouwer's archive](https://homepages.cwi.nl/~aeb/go/games/index.html).

```bash
python -m weiqi_zero.server.library path/to/games
```

It writes `data/library.db`; set `WEIQI_LIBRARY` to keep it somewhere else.

## Engine usage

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

## Training

```bash
python -m weiqi_zero.train --size 9 --iterations 10 --games 20 --simulations 100
```

Each iteration plays self-play games with the current network, then trains on
the recent positions. Weights are saved to `net.pt` (change with `--checkpoint`)
and training resumes from that file if it exists. A strong network needs many
hours of compute, so start small to check that it runs.

To measure progress, play the saved network against the plain Monte Carlo search
(colours swap every game):

```bash
python -m weiqi_zero.arena --checkpoint net.pt --games 10 --mcts-simulations 200
```

## Project layout

```text
weiqi_zero/
  engine/        rules: stones, groups, captures, ko, scoring
  mcts.py        Monte Carlo tree search
  net.py         policy and value network
  puct.py        network-guided search
  selfplay.py    self-play games that make training data
  train.py       training loop and checkpoints
  arena.py       matches between two players
  tsumego.py     life-and-death solver
  katago.py      talks to KataGo
  server/        FastAPI: games, accounts, ratings, security, news
web/src/         React app: play, learn, puzzles, replays, profiles
tests/           engine, search, network and server tests
```

## Roadmap

- [ ] Stronger 9x9 network
- [ ] Public deployment
- [ ] Ranked play

## Limitations

The ko rule compares only the previous position; superko is not detected.

## License

MIT. See [LICENSE](LICENSE).

KataGo's licence is in [THIRD_PARTY.md](THIRD_PARTY.md).

## Credits

Background piano music recorded by Kevin MacLeod ([incompetech.com](https://incompetech.com)):
"Gymnopedie No. 1" and "No. 2" (Erik Satie), "Prelude in C" (J. S. Bach) and "Fresh Air". Licensed under
[Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The MIT license of this project does not cover these recordings.

Paintings in the History tab: Cleveland Museum of Art, public domain (CC0); see
[CREDITS.txt](web/public/art/CREDITS.txt).

Game records: 20 games of Honinbo Shusaku from
[Andries Brouwer's archive](https://homepages.cwi.nl/~aeb/go/games/games/Shusaku/).
