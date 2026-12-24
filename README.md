# weiqi_zero

[![CI](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml/badge.svg)](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml)

A Go (weiqi) website with its own AlphaZero style engine. You can play a friend on one
screen or from a link, play a network that learned 9x9 only by playing itself, and work
through 252 life-and-death problems. Built as a first-year learning project.

![Home page](docs/screenshots/home.jpg)

| Playing | The count at the end |
|---|---|
| ![A game in progress](docs/screenshots/game.jpg) | ![Ending count](docs/screenshots/count.jpg) |
| **Puzzles** | **Profiles** |
| ![A life-and-death problem](docs/screenshots/puzzle.jpg) | ![A player profile](docs/screenshots/profile.jpg) |

## What it does

- **Three ways to play:** two people on one screen, an invite link (no account needed), or the
  computer, on 9x9, 13x13 or 19x19. Clocks, resume, resign, Chinese or Japanese counting.
- **A home-grown AI:** Monte Carlo tree search guided by a small policy and value network,
  trained by self play. After 200 training rounds it beat plain tree search 29 games to 11.
  Easy, Medium and Hard on 9x9; the bigger boards are beginner strength.
- **Puzzles with proven answers:** an exhaustive life-and-death solver (bitboards, Benson's
  algorithm) checks every problem, including ones adapted from the 1822 Gokyo Shumyo.
- **Keeping games:** replay them, share a link, or download SGF. Player profiles and search.
- **Security:** Argon2, hashed session tokens, rate and size limits, security headers, tested
  with hostile input, random games and junk requests.
- **Interface:** English, 中文, 日本語 and 한국어; light and dark themes; a three.js ink
  landscape; works on phones.

Built with Python, NumPy, PyTorch, FastAPI, SQLAlchemy, React and three.js.

Ranked play is not open yet.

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
pip install -e ".[dev,server,ml]"
pytest
ruff check .
```

## Run the server

```bash
uvicorn weiqi_zero.server.app:app --reload
```

Interactive API docs are off by default. To develop with them, start the server with
`WEIQI_DOCS=1` and open http://127.0.0.1:8000/docs.

By default the AI is the plain Monte Carlo search. To play against a trained
network, set `WEIQI_CHECKPOINT` to a file written by `weiqi_zero.train` (this
needs the `ml` extra). The network is used for 9x9 games only, the size it is
trained on; 13x13 and 19x19 keep the plain search:

```bash
WEIQI_CHECKPOINT=net.pt uvicorn weiqi_zero.server.app:app
```
 
| Request | What it does |
|---|---|
| `POST /games` with `{"size": 9, "color": "black"}` | start a game (size 9, 13 or 19; `color` is yours) |
| `GET /games/{id}` | current board, whose turn it is, score, winner if over |
| `POST /games/{id}/move` with `{"row": 3, "col": 4}` or `{"is_pass": true}` | play a move; the reply includes the AI's answer |
| `POST /games` with `{"mode": "local"}` | two people share one screen: whoever's turn it is plays, no AI |
| `POST /games` with `{"mode": "online", "color": "black"}` | play a friend online: the reply has an invite `id` and your `seat_token` |
| `POST /games/{id}/join` | what an invite link does: take the free seat and get your own `seat_token` |
| `POST /auth/register`, `POST /auth/login` | create an account / log in; returns a token to send as `Authorization: Bearer <token>` |
| `GET /auth/me`, `POST /auth/logout` | your name and ratings / end the session |
| `GET /users/me/games` | your saved games, newest first |
| `GET /leaderboard?size=9` | top players by rating for a board size |

In online games each player sends their `seat_token` in an `X-Seat-Token` header
to move; anyone with the game id can watch. Guests can play, and only games
against the AI are rated. Games against the AI need no seat token.

Games are saved in a database (SQLite file `weiqi_zero.db` by default; set
`WEIQI_DATABASE_URL` to use another database), so they survive a restart.
Passwords are hashed with Argon2 and login tokens are stored only as hashes.
Login tokens expire after 30 days. After 5 wrong passwords for the same username
from the same address, login is refused for 15 minutes (HTTP 429 with a
`Retry-After` header). That counter lives in memory, so it resets on restart;
behind a reverse proxy, configure the proxy to pass the real client address.
Logged-in games are rated with Elo (start 1200, one rating per board size);
guest games are not. The AI is treated as an opponent with a fixed rating per
board size, 1000 by default. Set it with `WEIQI_AI_RATING`, for example
`WEIQI_AI_RATING=1400` for every size or `WEIQI_AI_RATING=9=1400,19=1100` per
size. The arena prints a rough rating gap after a match; the real number is best
set from games against known players, so adjust it as ranked games come in.

### Settings for a public server

| Variable | What it does |
|---|---|
| `WEIQI_ALLOWED_ORIGINS` | comma separated web addresses allowed to call the API (default: localhost) |
| `WEIQI_DATABASE_URL` | where games and accounts are kept |
| `WEIQI_CHECKPOINT` | the trained network for Medium and Hard |
| `WEIQI_KATAGO_MODEL` | a [KataGo](https://github.com/lightvector/KataGo) network file: KataGo then plays every level and board size instead |
| `WEIQI_KATAGO_VISITS` | how hard KataGo thinks on Hard (default 200); lower it on a slow server |
| `WEIQI_KATAGO`, `WEIQI_KATAGO_CONFIG` | the program and its config, if not `katago` and the config beside the model |

Behind a proxy, start uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy address>`, or
all visitors share one rate limit. Run a single server process.

## Game records

`weiqi_zero/records/` holds the games listed on the Games page: 20 games of
Honinbo Shusaku (1829-1862), from
[Andries Brouwer's archive](https://homepages.cwi.nl/~aeb/go/games/games/Shusaku/).
Add any `.sgf` file there and restart the server to list it.

## Scenery

The background is a 3D ink-wash landscape drawn with [three.js](https://threejs.org)
(MIT licence). The peaks, pines and mist are all generated by code in
`web/src/landscape.js`, so there are no image files.

## Run the web app

Start the server above, then in a second terminal (needs Node 20 or newer):

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. To point it at another server, set `VITE_API_URL`.
Run the web tests with `npm test`.

## Train the network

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
  engine/
    board.py       rules: stones, groups, liberties, captures, suicide, ko, scoring
  mcts.py          Monte Carlo tree search
  net.py           board encoding and policy/value network
  puct.py          network-guided tree search
  net_ai.py        turns a trained network into the server's player
  selfplay.py      self-play games that make training data
  train.py         training loop and checkpoints
  arena.py         matches between two players
  server/
    app.py         FastAPI server: games, accounts, leaderboard
    db.py          database tables
    security.py    password hashing, login tokens
    ratings.py     Elo maths
web/               React app (Vite): home, game screen, board, API client
tests/
  test_board.py    rules tests
  test_mcts.py     search tests
  test_net.py      network tests
  test_puct.py     network-guided search tests
  test_selfplay.py self-play and training tests
  test_net_ai.py   playing with a trained network
  test_arena.py    match tests
  test_server.py   game API tests
  test_accounts.py accounts, ratings, saved games
  test_ratings.py  Elo and password helpers
.github/workflows/
  ci.yml           runs ruff + pytest on every push and pull request
```

## Roadmap

- [x] Rules, scoring, tree search, network and self play
- [x] Web app, accounts, puzzles and game records
- [ ] A stronger 9x9 network
- [ ] Put it online
- [ ] Ranked play between people

## Notes

Simple ko only looks back one position. Longer repetition cycles (superko) are
not detected yet.

## License

MIT. See [LICENSE](LICENSE).

## Credits

Background piano music recorded by Kevin MacLeod ([incompetech.com](https://incompetech.com)):
"Gymnopedie No. 1" and "No. 2" (Erik Satie), "Prelude in C" (J. S. Bach) and "Fresh Air". Licensed under
[Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The MIT license of this project does not cover these recordings.
