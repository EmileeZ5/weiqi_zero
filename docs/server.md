# Server reference

## Running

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

## Settings for a public server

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

## Before launch

The privacy page, terms and "Report a problem" show the address in
`web/src/contact.js`; build with `VITE_CONTACT_EMAIL` to use another.

To remove something abusive (same `WEIQI_DATABASE_URL` as the server, then
restart it):

```sh
python -m weiqi_zero.server.admin delete-user NAME
python -m weiqi_zero.server.admin clear-bio NAME
python -m weiqi_zero.server.admin delete-game ID
```

