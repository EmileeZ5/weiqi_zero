# weiqi_zero 围棋

[![CI](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml/badge.svg)](https://github.com/EmileeZ5/weiqi_zero/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![License](https://img.shields.io/badge/license-MIT-green)

**A full Go website, built from the rules up:** an engine, an AlphaZero style network trained
only by playing itself, a life-and-death solver, and a web app to play, learn and study in,
set in an ink-wash landscape drawn entirely in code. A first-year student's project.

![The home page: an ink landscape behind three ways to play](docs/screenshots/home.jpg)

## Highlights

- **A home-grown AI.** Monte Carlo tree search guided by a small policy and value network,
  trained by self play. After 200 training rounds it beat plain tree search 29 games to 11 on 9x9.
  For stronger play on every board size the server can use [KataGo](https://github.com/lightvector/KataGo).
- **Puzzles with proven answers.** An exhaustive solver (bitboards, Benson's algorithm) checks all
  252 life-and-death problems, including ones adapted from the 1822 *Gokyo Shumyo*.
- **Play with anyone.** Two people on one screen, an invite link with no account, or the computer,
  on 9x9, 13x13 or 19x19, with clocks and Chinese or Japanese counting.
- **Tested under load.** A test with 200 simulated players exposed stalls and database errors;
  fixing them meant releasing connections while the computer thinks and turning away a full queue.
- **Built to be trusted.** Argon2 passwords, hashed session tokens, rate and size limits, security
  headers, and over 500 automated tests including hostile input and random games.

## A tour

### A real board for real games

![A 19x19 game in the middle of a fight, with the move list](docs/screenshots/game.jpg)

### The score counts itself out

![Territory marked on the board and the final count: Black wins by 3.5](docs/screenshots/count.jpg)

### Learn by playing

Ten short lessons where you place the stones yourself, from breaths to fake eyes.

![A lesson showing the breaths of stones in the corner, side and middle](docs/screenshots/learn.jpg)

| Puzzle library | Where the game comes from |
|---|---|
| ![The puzzle library](docs/screenshots/puzzle.jpg) | ![A painted screen of scholars playing Go](docs/screenshots/about.jpg) |

### On a phone

![The home page, a game and a lesson on phone screens](docs/screenshots/phone.jpg)

Also: replays with shareable links and SGF download, player profiles and search, five colour themes
in light and dark, background music, and four languages (English, 中文, 日本語, 한국어).

**Stack:** Python, NumPy, PyTorch, FastAPI, SQLAlchemy, React, three.js.
Ranked play between people is not open yet.

## Run it

```bash
git clone https://github.com/EmileeZ5/weiqi_zero.git
cd weiqi_zero
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev,server,ml]"
pytest
ruff check .
```

Then start the server and, in a second terminal (Node 20 or newer), the web app:

```bash
uvicorn weiqi_zero.server.app:app --reload
```

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. To point it at another server, set `VITE_API_URL`. Run the web tests with `npm test`.

## Details

<details>
<summary><b>Using the engine from Python</b></summary>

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

</details>

<details>
<summary><b>Training the network</b></summary>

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

</details>

<details>
<summary><b>Server API and behaviour</b></summary>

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

</details>

<details>
<summary><b>Settings for a public server</b></summary>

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

</details>

<details>
<summary><b>Project layout</b></summary>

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

</details>

<details>
<summary><b>Game records and scenery</b></summary>

`weiqi_zero/records/` holds 20 games of Honinbo Shusaku (1829-1862), from
[Andries Brouwer's archive](https://homepages.cwi.nl/~aeb/go/games/games/Shusaku/).
Add any `.sgf` file there and restart the server to list it.

The background is drawn with [three.js](https://threejs.org) (MIT licence): peaks, pines and mist are
generated by code in `web/src/landscape.js`, so there are no image files.

</details>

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

Paintings on the About page: Cleveland Museum of Art, public domain (CC0); see
[CREDITS.txt](web/public/art/CREDITS.txt).
