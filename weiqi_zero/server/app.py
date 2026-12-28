"""FastAPI server: play Go against the MCTS engine, with accounts and ranking.

Games are saved in a database as lists of moves, so they survive a restart.
Logged-in players get an Elo rating per board size; guests can play unrated.

Run it with:  uvicorn weiqi_zero.server.app:app --reload
Set WEIQI_DATABASE_URL to use a database other than ./weiqi_zero.db.
"""

from __future__ import annotations

import math
import os
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from dataclasses import asdict, dataclass, field
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from weiqi_zero import katago
from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.mcts import Move, mcts_move
from weiqi_zero.puzzles import PUZZLES, attempt, daily_puzzle, hint
from weiqi_zero.scoring import KOMI as RULE_KOMI
from weiqi_zero.scoring import count
from weiqi_zero.server.db import (
    START_RATING,
    AuthToken,
    GameRecord,
    Rating,
    User,
    delete_user,
    make_engine,
    make_sessions,
    utcnow,
)
from weiqi_zero.server.library import LIBRARY_PATH, LibraryPage, library_game, search_library
from weiqi_zero.server.news import Headline, News, fetch_url
from weiqi_zero.server.ratings import AI_RATING, new_rating, parse_ai_ratings
from weiqi_zero.server.security import (
    Limits,
    LoginLimiter,
    hash_password,
    hash_token,
    new_token,
    password_problem,
    verify_password,
)
from weiqi_zero.server.study import (
    Analysis,
    Leads,
    MoveToReview,
    PuzzleHint,
    PuzzleList,
    PuzzleResult,
    PuzzleTry,
    RecordSummary,
    Replay,
    ReplayMove,
    Review,
    SgfUpload,
    load_records,
    puzzle_state,
    replay_view,
)
from weiqi_zero.sgf import replay_moves

KOMI = 7.5
OWN_AI = "weiqi_zero AI"
SIZES = (9, 13, 19)

# How many MCTS simulations the AI gets per move. Bigger boards get fewer so a
# reply stays reasonably quick. Raise these when search gets faster.
DEFAULT_SIMULATIONS = {9: 200, 13: 60, 19: 25}
# Strength levels, 9x9 only. Plain MCTS is weak; the network searching longer is strongest.
EASY_SIMULATIONS = {9: 30}
NET_SIMULATIONS = {"medium": 40, "hard": 600}
# Without a network, "hard" is plain MCTS searching longer.
HARD_SIMULATIONS = {9: 600}
# Added to the AI's rating, so easy wins are worth less.
LEVEL_RATING = {"easy": -250.0, "medium": 0.0, "hard": 150.0}
# A trained network is only used on the sizes it learned; the rest get plain MCTS.
NET_SIZES = (9,)
TOKEN_LIFETIME = timedelta(days=30)

AI = Callable[[Board], Move]

# Thinking about a move takes a whole processor core, so only this many at once.
AI_AT_ONCE = 2
# How many more may wait their turn. Past this they are told to try again, so that
# waiting never uses up the threads everything else is served from (40).
AI_QUEUE = 24
# Names nobody may take: they could pass for the site or for a seat at the board.
RESERVED_NAMES = frozenset(
    {"admin", "administrator", "moderator", "system", "support", "weiqi_zero", "weiqizero",
     "guest", "black", "white", "me"}
)
# The kitten pictures the site offers (web/public/cats).
KITTENS = 13
# Characters that change the order text is drawn in.
_BIDI = dict.fromkeys([*range(0x202A, 0x202F), *range(0x2066, 0x206A)])
LOCAL_ORIGINS = ["http://localhost:5173", "http://localhost:3000"]


def origins_from(setting: str) -> list[str]:
    """The web addresses allowed to call the API, from WEIQI_ALLOWED_ORIGINS."""
    origins = [part.strip().rstrip("/") for part in setting.split(",") if part.strip()]
    if "*" in origins:
        raise ValueError("list the site's addresses; * would let any website call the API")
    return origins or LOCAL_ORIGINS

_NAMES = {BLACK: "black", WHITE: "white"}
_COLORS = {"black": BLACK, "white": WHITE}

# Checked when a username does not exist, so a missing user and a wrong
# password take about the same time and give the same answer.
_DUMMY_HASH = hash_password("a password nobody uses")


# ---------------------------------------------------------------- schemas


class NewGame(BaseModel):
    size: Literal[9, 13, 19] = 9
    color: Literal["black", "white"] = "black"  # the human's colour (online: the creator's)
    # ai: play the computer. local: two people share one screen.
    # online: share an invite link; a friend joins the other seat.
    mode: Literal["ai", "local", "online"] = "ai"
    scoring: Literal["chinese", "japanese"] = "chinese"  # how the game is counted
    # White's compensation for moving second; left out, the counting rules decide.
    # Only half points, so that a game cannot be tied.
    komi: Literal[0.5, 5.5, 6.5, 7.5] | None = None
    score_check: bool = True  # may players look at the score before the game ends?
    level: Literal["easy", "medium", "hard"] = "medium"  # the computer's strength (9x9)
    minutes: Literal[1, 5, 10, 20, 30, 60] | None = None  # main time each; None: no clock
    periods: Literal[0, 1, 3, 5] = 0  # Japanese byo-yomi periods after the main time
    period_seconds: Literal[30, 60] = 30


class MoveRequest(BaseModel):
    row: int | None = None
    col: int | None = None
    is_pass: bool = False

    @model_validator(mode="after")
    def need_a_point_unless_passing(self) -> MoveRequest:
        if not self.is_pass and (self.row is None or self.col is None):
            raise ValueError("give both row and col, or set is_pass")
        return self


class PlayedMove(BaseModel):
    row: int | None
    col: int | None
    is_pass: bool


class Score(BaseModel):
    black: int
    white: int


class SideCount(BaseModel):
    stones: int
    territory: int
    captures: int
    total: int


class CountDetail(BaseModel):
    black: SideCount
    white: SideCount


class ClockState(BaseModel):
    black: float  # seconds left, byo-yomi periods included
    white: float
    running: str | None  # whose time is going down now
    periods: int
    period_seconds: int


class GameState(BaseModel):
    id: str
    size: int
    board: list[list[int]]  # 0 empty, 1 black, -1 white
    human: str
    to_play: str
    over: bool
    score: Score | None  # None while a game that hides it is still going
    winner: str | None
    ai_move: PlayedMove | None
    last_move: PlayedMove | None  # the most recent move by either side
    mode: str
    you: str | None  # "black", "white", "both" (shared screen) or None (watching)
    waiting: bool  # online game still waiting for the friend to join
    seat_token: str | None  # only given out once, when a seat is created or taken
    rated: bool  # True when the game belongs to a logged-in player
    rating_change: float | None  # set once a rated game has finished
    scoring: str  # "chinese" or "japanese"
    komi: float
    detail: CountDetail | None
    territory: list[list[int]]  # empty points: estimated during play, exact at the end
    score_check: bool
    level: str
    clock: ClockState | None
    timed_out: bool  # the game was lost on time
    moves: list[tuple[int, int] | None]  # every move so far, None for a pass
    resigned: str | None
    drawn: bool
    draw_offer: str | None  # who is offering a draw, if anyone


class Register(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_]{3,32}$")
    password: str = Field(min_length=8, max_length=128)


class Login(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class PasswordConfirm(BaseModel):
    password: str = Field(max_length=128)


class LoginSession(BaseModel):
    signed_in_at: str
    current: bool


class Account(BaseModel):
    username: str
    ratings: dict[int, int]  # board size -> rating
    avatar: int = 0


class AuthResponse(Account):
    token: str


class LeaderboardRow(BaseModel):
    rank: int
    username: str
    rating: int
    games: int


class GameSummary(BaseModel):
    id: str
    size: int
    human: str
    over: bool
    winner: str | None
    rating_change: float | None
    moves: int
    created_at: str


class SizeRecord(BaseModel):
    size: int
    played: int
    wins: int


class PublicGame(BaseModel):
    """A finished game as shown on someone's profile."""

    id: str
    size: int
    colour: str
    won: bool
    moves: int
    date: str


class Profile(BaseModel):
    """What anyone may see about a player: no password, sessions or tokens."""

    username: str
    joined: str
    played: int
    wins: int
    sizes: list[SizeRecord]
    recent: list[PublicGame]  # the latest finished games, newest first
    bio: str
    avatar: int


class ActivePlayer(BaseModel):
    username: str
    played: int
    wins: int
    avatar: int = 0


class AvatarChange(BaseModel):
    avatar: int = Field(ge=0, le=KITTENS)


class Opponent(BaseModel):
    name: str
    level_sizes: list[int]  # board sizes where Easy, Medium and Hard differ


class BioChange(BaseModel):
    bio: str = Field(max_length=160)


# ------------------------------------------------------------------ games


@dataclass
class Game:
    board: Board
    human: int
    user_id: int | None = None
    mode: str = "ai"
    black_seat: str | None = None  # hash of the seat token (online games)
    white_seat: str | None = None
    moves: list = field(default_factory=list)  # [row, col] or None for a pass
    rating_change: float | None = None
    scoring: str = "chinese"
    komi: float | None = None
    score_check: bool = True
    level: str = "medium"
    byo_periods: int = 0
    byo_seconds: int = 0
    left: dict[int, float] | None = None  # seconds left by colour; None: no clock
    turn_since: float | None = None  # when the running clock started; clocks wait for move one
    timed_out: bool = False
    timer: Callable[[], float] = time.time
    resigned: str | None = None
    drawn: bool = False
    draw_offer: int | None = None  # the colour offering; forgotten if the server restarts
    lock: threading.Lock = field(default_factory=threading.Lock)

    @property
    def over(self) -> bool:
        """Two passes, a resignation or an agreed draw."""
        return self.board.is_over() or self.resigned is not None or self.drawn


def time_left(game: Game, color: int) -> float:
    spent = 0.0
    if game.turn_since is not None and color == game.board.to_play:
        spent = game.timer() - game.turn_since
    return max(0.0, game.left[color] - spent)


def _clock(game: Game) -> ClockState | None:
    if game.left is None:
        return None
    return ClockState(
        black=round(time_left(game, BLACK), 1),
        white=round(time_left(game, WHITE), 1),
        running=None if game.turn_since is None else _NAMES[game.board.to_play],
        periods=game.byo_periods,
        period_seconds=game.byo_seconds,
    )


def replay(size: int, moves: list) -> Board:
    """Rebuild a position from its moves. Black moves first, then alternate."""
    board = Board(size)
    color = BLACK
    for move in moves:
        board.play(PASS if move is None else (move[0], move[1]), color)
        color = -color
    return board


MAX_BODY = 500_000  # bytes: comfortably more than the largest .sgf we accept
MAX_CACHED_GAMES = 500
_LIMITED_POSTS = {"/auth/register": "register", "/games": "game", "/records/replay": "upload", "/auth/login": "login", "/analysis/leads": "analyse", "/analysis/move": "review"}


def _client(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _result(record: GameRecord) -> str:
    """The short form game records use: "W+R" is White by resignation."""
    if not record.winner:
        return ""
    if record.drawn:
        return "Draw"
    if record.resigned:
        how = "T" if record.timed_out else "R"
    else:
        board = replay(record.size, record.moves)
        tally = count(board, record.moves, record.scoring, record.komi)
        how = f"{abs(tally.black.total - tally.white.total - tally.komi):g}"
    return f"{record.winner[0].upper()}+{how}"


def game_view(record: GameRecord, username: str | None) -> Replay:
    """A stored game in the same shape as a game record."""
    colors = [BLACK if i % 2 == 0 else WHITE for i in range(len(record.moves))]
    played = SimpleNamespace(
        size=record.size,
        black_setup=[],
        white_setup=[],
        moves=[
            (color, None if move is None else (move[0], move[1]))
            for color, move in zip(colors, record.moves, strict=True)
        ],
    )
    mine = record.human == BLACK
    replay = Replay(
        size=record.size,
        black=("Black" if username is None else username if mine else "weiqi_zero AI"),
        white=("White" if username is None else "weiqi_zero AI" if mine else username),
        # The short form game records use: "W+R" is White by resignation.
        result=_result(record),
        date=record.created_at.date().isoformat(),
        event="",
        black_setup=[],
        white_setup=[],
        moves=[
            ReplayMove(color=_NAMES[s.color], point=s.point, captured=s.captured)
            for s in replay_moves(played)
        ],
    )
    return replay.model_copy(update={"rules": record.scoring, "komi": RULE_KOMI[record.scoring] if record.komi is None else record.komi, "id": record.id})


def _played(move: Move) -> PlayedMove:
    if move is PASS:
        return PlayedMove(row=None, col=None, is_pass=True)
    return PlayedMove(row=move[0], col=move[1], is_pass=False)


def _seat_color(game: Game, token: str | None) -> int | None:
    """Which colour a seat token sits at (None if it matches neither seat)."""
    if not token:
        return None
    hashed = hash_token(token)
    if hashed == game.black_seat:
        return BLACK
    if hashed == game.white_seat:
        return WHITE
    return None


def _waiting(game: Game) -> bool:
    return game.mode == "online" and (game.black_seat is None or game.white_seat is None)


def _state(
    game_id: str,
    game: Game,
    ai_move: Move | str = "none",
    viewer: int | None = None,
    seat_token: str | None = None,
) -> GameState:
    """`viewer` is the colour of whoever is asking, if they hold a seat."""
    board = game.board
    over = game.over
    # Hidden here, on the server, so the page never receives what it may not show.
    hidden = not over and not game.score_check
    tally = count(board, game.moves, game.scoring, game.komi, estimate=not over)
    winner = None
    if game.drawn:
        winner = "draw"
    elif game.resigned is not None:
        winner = "white" if game.resigned == "black" else "black"
    elif over:
        winner = _NAMES[tally.winner()]
    return GameState(
        id=game_id,
        size=board.size,
        board=board.grid.tolist(),
        human="both" if game.mode == "local" else _NAMES[game.human],
        to_play=_NAMES[board.to_play],
        over=over,
        score=None if hidden else Score(black=tally.black.total, white=tally.white.total),
        winner=winner,
        ai_move=None if isinstance(ai_move, str) else _played(ai_move),
        last_move=_last_move(game),
        mode=game.mode,
        you=_you(game, viewer),
        waiting=_waiting(game),
        seat_token=seat_token,
        rated=game.user_id is not None,
        rating_change=None if game.rating_change is None else round(game.rating_change, 1),
        scoring=game.scoring,
        komi=tally.komi,
        detail=None
        if hidden
        else CountDetail(black=asdict(tally.black), white=asdict(tally.white)),
        territory=[] if hidden else tally.territory,
        score_check=game.score_check,
        level=game.level,
        clock=_clock(game),
        timed_out=game.timed_out,
        moves=[None if m is None else (m[0], m[1]) for m in game.moves],
        resigned=game.resigned,
        drawn=game.drawn,
        draw_offer=None if game.draw_offer is None else _NAMES[game.draw_offer],
    )


def _last_move(game: Game) -> PlayedMove | None:
    if not game.moves:
        return None
    move = game.moves[-1]
    return _played(PASS if move is None else (move[0], move[1]))


def _you(game: Game, viewer: int | None) -> str | None:
    if game.mode == "local":
        return "both"
    if game.mode == "ai":
        return _NAMES[game.human]
    return None if viewer is None else _NAMES[viewer]


def _account(db: Session, user: User) -> Account:
    rows = db.query(Rating).filter(Rating.user_id == user.id).all()
    ratings = {size: round(START_RATING) for size in SIZES}
    ratings.update({row.size: round(row.rating) for row in rows})
    return Account(username=user.username, ratings=ratings, avatar=user.avatar)


def _expired(row: AuthToken, lifetime: timedelta) -> bool:
    """True once a login token is older than `lifetime`."""
    created = row.created_at
    if created.tzinfo is None:  # SQLite hands back naive datetimes; they are UTC
        created = created.replace(tzinfo=UTC)
    return datetime.now(UTC) - created >= lifetime


def _bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="invalid authorization header")
    return token


def mcts_ai(board: Board) -> Move:
    """The default player: plain Monte Carlo tree search."""
    return mcts_move(board, simulations=DEFAULT_SIMULATIONS[board.size], komi=KOMI)


def create_app(
    ai: AI | None = None,
    database_url: str = "sqlite://",
    ai_ratings: dict[int, float] | None = None,
    token_lifetime: timedelta = TOKEN_LIFETIME,
    login_limiter: LoginLimiter | None = None,
    records_dir: Path | None = None,
    library_path: Path | None = None,
    news_fetch: Callable[[str], bytes] | None = None,
    limits: Limits | None = None,
    docs: bool = False,
    timer: Callable[[], float] = time.time,
    origins: list[str] | None = None,
    levels: dict[str, AI] | None = None,
    opponent: str = OWN_AI,
    ai_at_once: int = AI_AT_ONCE,
    ai_queue: int = AI_QUEUE,
    analyst: Callable[..., list[float]] | None = None,
    reviewer: Callable[..., tuple[tuple[int, int] | None, float]] | None = None,
) -> FastAPI:
    """Build the app.

    Pass `ai` (a function Board -> move) to replace the default MCTS player,
    which tests do to stay fast. The default database is in memory; pass a URL
    such as "sqlite:///weiqi_zero.db" to keep data on disk. `ai_ratings` maps a
    board size to the AI's Elo rating (default 1000 for sizes not given). Login
    tokens stop working after `token_lifetime`; `login_limiter` slows down
    repeated wrong passwords.
    """
    ai_ratings = ai_ratings or {}
    limiter = login_limiter or LoginLimiter()
    limits = limits or Limits()

    players = levels or (dict.fromkeys(LEVEL_RATING, ai) if ai else default_levels())
    engine = make_engine(database_url)
    sessions = make_sessions(engine)
    cache: dict[str, Game] = {}  # games in memory; the database is the source of truth
    cache_lock = threading.Lock()
    analyses: dict[str, list[float]] = {}  # games already judged
    reviews: dict[str, tuple] = {}
    analysing = threading.Lock()  # one at a time: each takes a while
    waiting = threading.BoundedSemaphore(4)
    thinking = threading.BoundedSemaphore(ai_at_once)
    queue = threading.BoundedSemaphore(ai_at_once + ai_queue)
    # Two games of one player may end together; rate them one at a time.
    rating_lock = threading.Lock()

    # The interactive API pages are a map for attackers, so they are off unless asked for.
    app = FastAPI(
        title="weiqi_zero",
        docs_url="/docs" if docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if docs else None,
    )
    app.state.sessions = sessions

    def refused(request: Request) -> Response | None:
        """Turn away oversized bodies and floods before doing any work."""
        if "transfer-encoding" in request.headers:
            return JSONResponse({"detail": "send the length of the request"}, status_code=411)
        length = request.headers.get("content-length", "0")
        if not length.isdigit() or int(length) > MAX_BODY:
            return JSONResponse({"detail": "that request is too large"}, status_code=413)
        if request.method == "OPTIONS":
            return None
        client = _client(request)
        rules = ["request"]
        if request.method == "POST":
            rules += [
                rule
                for path, rule in _LIMITED_POSTS.items()
                if request.url.path.rstrip("/") == path
            ]
        if request.method == "POST" and request.url.path.startswith("/puzzles/"):
            rules.append("puzzle")  # the solver can work for seconds
        for rule in rules:
            wait = limits.wait(rule, client)
            if wait:
                return JSONResponse(
                    {"detail": "too many requests, try again later"},
                    status_code=429,
                    headers={"Retry-After": str(wait)},
                )
        for rule in rules:
            limits.count(rule, client)
        return None

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = refused(request) or await call_next(request)
        if not docs:
            response.headers["Content-Security-Policy"] = "default-src 'none'"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        # Ignored over plain http, so it changes nothing in development.
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if request.url.path.startswith("/auth"):
            response.headers["Cache-Control"] = "no-store"  # never keep tokens around
        return response

    # Added last so it wraps everything: even a refusal can be read by our own page.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins or LOCAL_ORIGINS,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ------------------------------------------------------ dependencies

    def get_db() -> Iterator[Session]:
        with sessions() as db:
            yield db

    def current_user(
        authorization: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> User | None:
        """The logged-in user, None for a guest, 401 for a bad token."""
        token = _bearer_token(authorization)
        if token is None:
            return None
        row = db.get(AuthToken, hash_token(token))
        if row is not None and _expired(row, token_lifetime):
            db.delete(row)
            db.commit()
            row = None
        user = db.get(User, row.user_id) if row else None
        if user is None:
            raise HTTPException(status_code=401, detail="invalid or expired token")
        return user

    def require_user(user: User | None = Depends(current_user)) -> User:
        if user is None:
            raise HTTPException(status_code=401, detail="log in first")
        return user

    def issue_token(db: Session, user: User) -> AuthResponse:
        for old in db.query(AuthToken).filter(AuthToken.user_id == user.id).all():
            if _expired(old, token_lifetime):
                db.delete(old)
        token = new_token()
        db.add(AuthToken(token_hash=hash_token(token), user_id=user.id))
        db.commit()
        account = _account(db, user)
        return AuthResponse(token=token, **account.model_dump())

    # --------------------------------------------------------- game logic

    def load_game(db: Session, game_id: str) -> Game:
        with cache_lock:
            game = cache.pop(game_id, None)
            if game is not None:
                cache[game_id] = game  # most recently used, so dropped last
                return game
            record = db.get(GameRecord, game_id)
            if record is None:
                raise HTTPException(status_code=404, detail="no such game")
            game = Game(
                board=replay(record.size, record.moves),
                human=record.human,
                user_id=record.user_id,
                mode=record.mode,
                scoring=record.scoring,
                komi=record.komi,
                score_check=record.score_check,
                level=record.level,
                byo_periods=record.byo_periods,
                byo_seconds=record.byo_seconds,
                left=None
                if record.black_left is None
                else {BLACK: record.black_left, WHITE: record.white_left},
                turn_since=record.turn_since,
                timed_out=record.timed_out,
                timer=timer,
                resigned=record.resigned,
                drawn=record.drawn,
                black_seat=record.black_seat,
                white_seat=record.white_seat,
                moves=list(record.moves),
                rating_change=record.rating_delta,
            )
            remember(game_id, game)
            return game

    def remember(game_id: str, game: Game) -> None:
        """Keep a game in memory, dropping the oldest ones (the database has them all)."""
        cache[game_id] = game
        while len(cache) > MAX_CACHED_GAMES:
            del cache[next(iter(cache))]

    def authorize(game: Game, user: User | None) -> None:
        if game.user_id is None:
            return  # guest games are open to whoever has the id
        if user is None:
            raise HTTPException(status_code=401, detail="log in to play this game")
        if user.id != game.user_id:
            raise HTTPException(status_code=403, detail="this is not your game")

    def tick(db: Session, game_id: str, game: Game) -> None:
        """End the game if the player to move has run out of time. Holds the lock."""
        if game.turn_since is None or game.over:
            return
        color = game.board.to_play
        if time_left(game, color) > 0:
            return
        game.left[color] = 0.0
        game.turn_since = None
        game.resigned = _NAMES[color]
        game.timed_out = True
        save(db, game_id, game)
        db.commit()

    def press_clock(game: Game, mover: int) -> None:
        """Charge the player who just moved, then start the other clock."""
        if game.left is None:
            return
        if game.turn_since is not None:
            spent = game.timer() - game.turn_since
            left = max(0.0, game.left[mover] - spent)
            # Japanese byo-yomi: a period you move within is given back whole.
            if game.byo_periods and left <= game.byo_periods * game.byo_seconds:
                left = math.ceil(left / game.byo_seconds) * game.byo_seconds
            game.left[mover] = float(left)

    def apply_ai_turn(game: Game) -> Move | str:
        """Let the AI move if the game is running and it is its turn."""
        board = game.board
        if game.mode != "ai" or board.is_over() or board.to_play == game.human:
            return "none"
        if not queue.acquire(blocking=False):
            raise HTTPException(
                status_code=503,
                detail="the computer is busy, try again in a moment",
                headers={"Retry-After": "3"},
            )
        try:
            with thinking:
                move = players[game.level](board)
        finally:
            queue.release()
        board.play(move, board.to_play)
        game.moves.append(None if move is PASS else [move[0], move[1]])
        return move

    def forget(game_id: str) -> None:
        """Drop the copy in memory, so it is rebuilt from what was last saved."""
        with cache_lock:
            cache.pop(game_id, None)

    def save(db: Session, game_id: str, game: Game) -> None:
        with rating_lock:
            _save(db, game_id, game)

    def _save(db: Session, game_id: str, game: Game) -> None:
        """Write the moves to the database, and rate the game when it ends."""
        record = db.get(GameRecord, game_id)
        if record is None:  # the account was deleted while this request was running
            forget(game_id)
            raise HTTPException(status_code=404, detail="no such game")
        record.moves = list(game.moves)
        if game.left is not None:
            record.black_left, record.white_left = game.left[BLACK], game.left[WHITE]
            record.turn_since = game.turn_since
            record.timed_out = game.timed_out
        if game.over and not record.over:
            record.over = True
            record.resigned = game.resigned
            record.drawn = game.drawn
            if game.drawn:
                winner = None
            elif game.resigned:
                winner = WHITE if game.resigned == "black" else BLACK
            else:
                winner = count(game.board, game.moves, game.scoring, game.komi).winner()
            record.winner = "draw" if winner is None else _NAMES[winner]
            record.finished_at = utcnow()
            if record.user_id is not None:
                rating = (
                    db.query(Rating)
                    .filter(Rating.user_id == record.user_id, Rating.size == record.size)
                    .one_or_none()
                )
                if rating is None:
                    rating = Rating(
                        user_id=record.user_id, size=record.size, rating=START_RATING, games=0
                    )
                    db.add(rating)
                before = rating.rating
                score = 1.0 if winner == game.human else 0.0
                opponent = ai_ratings.get(record.size, AI_RATING) + LEVEL_RATING[record.level]
                rating.rating = new_rating(before, opponent, score)
                rating.games += 1
                record.rating_delta = rating.rating - before
                game.rating_change = record.rating_delta
        db.commit()

    # ------------------------------------------------------------ routes

    @app.get("/opponent", response_model=Opponent)
    def who_you_play() -> Opponent:
        sizes = list(SIZES) if opponent != OWN_AI else [9]
        return Opponent(name=opponent, level_sizes=sizes)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # ------------------------------------------- game records and puzzles

    records = load_records(records_dir)
    library = library_path or LIBRARY_PATH
    news = News(news_fetch)  # no fetcher (as in tests) means no headlines

    @app.get("/games/{game_id}/replay", response_model=Replay)
    def game_replay(
        game_id: str,
        db: Session = Depends(get_db),
    ) -> Replay:
        """A finished game, to step through and analyse.

        Open to whoever has the link (the id cannot be guessed): that is how a
        game is shared. It holds the moves, not the players' names.
        """
        game = load_game(db, game_id)
        if not game.over:
            raise HTTPException(status_code=409, detail="the game is not over")
        return game_view(db.get(GameRecord, game_id), None)

    @app.get("/news", response_model=list[Headline])
    def list_news() -> list[Headline]:
        return news.latest()

    @app.get("/records", response_model=list[RecordSummary])
    def list_records() -> list[RecordSummary]:
        return [summary for summary, _ in records.values()]

    @app.get("/records/{record_id}", response_model=Replay)
    def get_record(record_id: str) -> Replay:
        if record_id not in records:
            raise HTTPException(status_code=404, detail="no such record")
        return records[record_id][1]

    @app.get("/library", response_model=LibraryPage)
    def browse_library(
        player: str = Query("", max_length=60),
        opponent: str = Query("", max_length=60),
        event: str = Query("", max_length=80),
        since: int | None = Query(None, ge=0, le=3000),
        until: int | None = Query(None, ge=0, le=3000),
        page: int = Query(1, ge=1, le=100_000),
        newest: bool = False,
    ) -> LibraryPage:
        return search_library(library, player, opponent, event, since, until, page, newest)

    @app.get("/library/{game_id}", response_model=Replay)
    def get_library_game(game_id: int) -> Replay:
        if not 0 < game_id < 2**62:
            raise HTTPException(status_code=404, detail="no such record")
        try:
            game = library_game(library, game_id)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from None
        if game is None:
            raise HTTPException(status_code=404, detail="no such record")
        return game

    def judge(run: Callable[..., object] | None, game: Analysis, moves: int, known: dict):
        """Ask KataGo about a game, or give the answer it gave before."""
        if run is None:
            raise HTTPException(status_code=501, detail="analysis is not available on this server")
        key = game.model_dump_json()
        if key in known:
            return known[key]
        if not waiting.acquire(blocking=False):
            raise HTTPException(status_code=429, detail="the computer is busy, try again soon")
        try:
            # KataGo takes whole and half points only.
            komi = round((6.5 if game.komi is None else game.komi) * 2) / 2
            played = [(move.color, move.point) for move in game.moves[:moves]]
            with analysing:
                found = run(game.size, game.black_setup, game.white_setup, played, komi)
        except RuntimeError:
            raise HTTPException(status_code=422, detail="this game could not be analysed") from None
        finally:
            waiting.release()
        if len(known) >= MAX_CACHED_GAMES:
            known.pop(next(iter(known)))
        known[key] = found
        return found

    @app.post("/analysis/leads", response_model=Leads)
    def analyse(game: Analysis) -> Leads:
        """Who was ahead after every move, as KataGo sees it."""
        return Leads(leads=judge(analyst, game, len(game.moves), analyses))

    @app.post("/analysis/move", response_model=Review)
    def review_one_move(game: MoveToReview) -> Review:
        """What would have been better than one move, and by how much."""
        best, loss = judge(reviewer, game, game.move, reviews)
        return Review(best=best, loss=loss)

    @app.post("/records/replay", response_model=Replay)
    def replay_upload(upload: SgfUpload) -> Replay:
        """Replay a game file the visitor opened. Nothing is stored."""
        try:
            return replay_view(upload.sgf)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from None

    @app.get("/puzzles", response_model=PuzzleList)
    def list_puzzles() -> PuzzleList:
        return PuzzleList(
            daily=daily_puzzle(date.today()).id,
            puzzles=[puzzle_state(puzzle) for puzzle in PUZZLES],
        )

    def find_puzzle(puzzle_id: str):
        puzzle = next((p for p in PUZZLES if p.id == puzzle_id), None)
        if puzzle is None:
            raise HTTPException(status_code=404, detail="no such puzzle")
        return puzzle

    @app.post("/puzzles/{puzzle_id}/hint", response_model=PuzzleHint)
    def puzzle_hint(puzzle_id: str, request: PuzzleTry) -> PuzzleHint:
        puzzle = find_puzzle(puzzle_id)
        return PuzzleHint(point=hint(puzzle, request.moves[: puzzle.moves + 4]))

    @app.post("/puzzles/{puzzle_id}/try", response_model=PuzzleResult)
    def try_puzzle(puzzle_id: str, request: PuzzleTry) -> PuzzleResult:
        puzzle = find_puzzle(puzzle_id)
        limit = puzzle.moves if puzzle.kind == "capture" else len(request.moves)
        result = attempt(puzzle, request.moves[:limit])
        return PuzzleResult(
            status=result.status,
            board=result.board.grid.tolist(),
            reply=result.reply,
        )

    @app.post("/auth/register", status_code=201, response_model=AuthResponse)
    def register(request: Register, db: Session = Depends(get_db)) -> AuthResponse:
        username = request.username.lower()
        if username in RESERVED_NAMES:
            raise HTTPException(status_code=409, detail="that username is taken")
        problem = password_problem(username, request.password)
        if problem:
            raise HTTPException(status_code=422, detail=problem)
        if db.query(User).filter(User.username == username).first() is not None:
            raise HTTPException(status_code=409, detail="that username is taken")
        user = User(username=username, password_hash=hash_password(request.password))
        db.add(user)
        try:
            db.commit()
        except IntegrityError:  # someone registered the same name at the same moment
            db.rollback()
            raise HTTPException(status_code=409, detail="that username is taken") from None
        return issue_token(db, user)

    @app.post("/auth/login", response_model=AuthResponse)
    def login(
        request: Login, http_request: Request, db: Session = Depends(get_db)
    ) -> AuthResponse:
        client = _client(http_request)
        key = f"{client}|{request.username.lower()}"
        # One limit per name, and one across names so passwords cannot be "sprayed".
        wait = limiter.retry_after(key) or limits.wait("login-failed", client)
        if wait:
            raise HTTPException(
                status_code=429,
                detail="too many wrong passwords, try again later",
                headers={"Retry-After": str(wait)},
            )
        user = db.query(User).filter(User.username == request.username.lower()).first()
        stored = user.password_hash if user else _DUMMY_HASH
        valid = verify_password(request.password, stored)
        if user is None or not valid:
            limiter.record_failure(key)
            limits.count("login-failed", client)
            raise HTTPException(status_code=401, detail="wrong username or password")
        limiter.reset(key)
        return issue_token(db, user)

    @app.post("/auth/logout", status_code=204)
    def logout(
        authorization: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> Response:
        token = _bearer_token(authorization)
        row = db.get(AuthToken, hash_token(token)) if token else None
        if row is None:
            raise HTTPException(status_code=401, detail="invalid or expired token")
        db.delete(row)
        db.commit()
        return Response(status_code=204)

    @app.get("/auth/me", response_model=Account)
    def me(user: User = Depends(require_user), db: Session = Depends(get_db)) -> Account:
        return _account(db, user)

    def confirm_password(request: Request, user: User, password: str) -> None:
        """Ask again before anything sensitive, with the same guessing limit as login."""
        client = request.client.host if request.client else "unknown"
        key = f"{client}|{user.username}"
        wait = limiter.retry_after(key)
        if wait:
            raise HTTPException(
                status_code=429,
                detail="too many wrong passwords, try again later",
                headers={"Retry-After": str(wait)},
            )
        if not verify_password(password, user.password_hash):
            limiter.record_failure(key)
            # 403, not 401: the login itself is still good.
            raise HTTPException(status_code=403, detail="that password is not right")
        limiter.reset(key)

    def end_other_sessions(db: Session, user: User, authorization: str | None) -> None:
        keep = hash_token(_bearer_token(authorization))
        db.query(AuthToken).filter(
            AuthToken.user_id == user.id, AuthToken.token_hash != keep
        ).delete()

    @app.put("/auth/password", status_code=204)
    def change_password(
        body: PasswordChange,
        request: Request,
        authorization: str | None = Header(default=None),
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ) -> Response:
        """Change the password and sign out everywhere else."""
        confirm_password(request, user, body.current_password)
        problem = password_problem(user.username, body.new_password)
        if problem:
            raise HTTPException(status_code=422, detail=problem)
        user.password_hash = hash_password(body.new_password)
        end_other_sessions(db, user, authorization)
        db.commit()
        return Response(status_code=204)

    @app.get("/auth/sessions", response_model=list[LoginSession])
    def list_sessions(
        authorization: str | None = Header(default=None),
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ) -> list[LoginSession]:
        current = hash_token(_bearer_token(authorization))
        rows = (
            db.query(AuthToken)
            .filter(AuthToken.user_id == user.id)
            .order_by(AuthToken.created_at.desc())
            .all()
        )
        return [
            LoginSession(
                signed_in_at=row.created_at.replace(tzinfo=UTC).isoformat(),
                current=row.token_hash == current,
            )
            for row in rows
            if not _expired(row, token_lifetime)
        ]

    @app.post("/auth/sessions/end-others", status_code=204)
    def end_others(
        authorization: str | None = Header(default=None),
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ) -> Response:
        end_other_sessions(db, user, authorization)
        db.commit()
        return Response(status_code=204)

    @app.post("/auth/account/delete", status_code=204)
    def delete_account(
        body: PasswordConfirm,
        request: Request,
        user: User = Depends(require_user),
        db: Session = Depends(get_db),
    ) -> Response:
        """Remove the account and everything stored about it."""
        confirm_password(request, user, body.password)
        with cache_lock:
            for game_id, game in list(cache.items()):
                if game.user_id == user.id:
                    del cache[game_id]
        delete_user(db, user.id)
        db.commit()
        return Response(status_code=204)

    @app.get("/users/me/games", response_model=list[GameSummary])
    def my_games(
        user: User = Depends(require_user), db: Session = Depends(get_db)
    ) -> list[GameSummary]:
        records = (
            db.query(GameRecord)
            .filter(GameRecord.user_id == user.id)
            .order_by(GameRecord.created_at.desc())
            .limit(100)
            .all()
        )
        return [
            GameSummary(
                id=r.id,
                size=r.size,
                human=_NAMES[r.human],
                over=r.over,
                winner=r.winner,
                rating_change=None if r.rating_delta is None else round(r.rating_delta, 1),
                moves=len(r.moves),
                created_at=r.created_at.replace(tzinfo=UTC).isoformat(),
            )
            for r in records
        ]

    @app.put("/users/me/avatar", status_code=204)
    def change_avatar(
        body: AvatarChange, user: User = Depends(require_user), db: Session = Depends(get_db)
    ) -> Response:
        db.query(User).filter(User.id == user.id).update({"avatar": body.avatar})
        db.commit()
        return Response(status_code=204)

    @app.put("/users/me/bio", status_code=204)
    def change_bio(
        body: BioChange, user: User = Depends(require_user), db: Session = Depends(get_db)
    ) -> Response:
        """A line about yourself, shown on your public profile."""
        # One line, no stray spacing, nothing invisible that redraws the text around it.
        words = body.bio.translate(_BIDI).split()
        text = " ".join("".join(c for c in word if c.isprintable() or c == "\u200d") for word in words)
        db.query(User).filter(User.id == user.id).update({"bio": text})
        db.commit()
        return Response(status_code=204)

    @app.get("/users/me/games/{game_id}", response_model=Replay)
    def review_game(
        game_id: str, user: User = Depends(require_user), db: Session = Depends(get_db)
    ) -> Replay:
        """One of your own games, ready to step through."""
        record = db.get(GameRecord, game_id)
        if record is None or record.user_id != user.id:
            raise HTTPException(status_code=404, detail="no such game")
        return game_view(record, user.username)

    @app.get("/users", response_model=list[str])
    def find_players(
        q: str = Query("", max_length=32), db: Session = Depends(get_db)
    ) -> list[str]:
        """Usernames starting with what was typed."""
        start = q.strip().lower()
        if not start:
            return []
        rows = (
            db.query(User.username)
            # autoescape: a typed % or _ means that character, not "anything"
            .filter(User.username.startswith(start, autoescape=True))
            .order_by(User.username)
            .limit(10)
            .all()
        )
        return [name for (name,) in rows]

    @app.get("/players/active", response_model=list[ActivePlayer])
    def active_players(db: Session = Depends(get_db)) -> list[ActivePlayer]:
        """The fifty players with the most finished games against the computer."""
        finished = (
            db.query(User.username, GameRecord.human, GameRecord.winner)
            .join(GameRecord, GameRecord.user_id == User.id)
            .filter(GameRecord.mode == "ai", GameRecord.over)
            .all()
        )
        played: dict[str, int] = {}
        wins: dict[str, int] = {}
        for name, human, winner in finished:
            played[name] = played.get(name, 0) + 1
            wins[name] = wins.get(name, 0) + (winner == _NAMES[human])
        busiest = sorted(played, key=lambda name: (-played[name], name))[:50]
        kittens = dict(db.query(User.username, User.avatar).filter(User.username.in_(busiest)))
        return [
            ActivePlayer(username=n, played=played[n], wins=wins[n], avatar=kittens[n])
            for n in busiest
        ]

    @app.get("/users/{username}", response_model=Profile)
    def profile(username: str, db: Session = Depends(get_db)) -> Profile:
        user = db.query(User).filter(User.username == username.lower()).first()
        if user is None:
            raise HTTPException(status_code=404, detail="no such player")
        finished = (
            db.query(GameRecord)
            .filter(GameRecord.user_id == user.id, GameRecord.mode == "ai", GameRecord.over)
            .order_by(GameRecord.finished_at.desc())
            .all()
        )
        sizes = []
        for size in SIZES:
            games = [g for g in finished if g.size == size]
            wins = sum(g.winner == _NAMES[g.human] for g in games)
            sizes.append(SizeRecord(size=size, played=len(games), wins=wins))
        return Profile(
            username=user.username,
            joined=user.created_at.replace(tzinfo=UTC).isoformat(),
            played=sum(s.played for s in sizes),
            wins=sum(s.wins for s in sizes),
            sizes=sizes,
            recent=[
                PublicGame(
                    id=g.id,
                    size=g.size,
                    colour=_NAMES[g.human],
                    won=g.winner == _NAMES[g.human],
                    moves=len(g.moves),
                    date=(g.finished_at or g.created_at).replace(tzinfo=UTC).isoformat(),
                )
                for g in finished[:10]
            ],
            bio=user.bio,
            avatar=user.avatar,
        )

    @app.get("/leaderboard", response_model=list[LeaderboardRow])
    def leaderboard(
        size: int = Query(9), limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)
    ) -> list[LeaderboardRow]:
        if size not in SIZES:
            raise HTTPException(status_code=422, detail="size must be 9, 13 or 19")
        rows = (
            db.query(Rating, User.username)
            .join(User, Rating.user_id == User.id)
            .filter(Rating.size == size, Rating.games > 0)
            .order_by(Rating.rating.desc(), User.username)
            .limit(limit)
            .all()
        )
        return [
            LeaderboardRow(rank=i, username=name, rating=round(r.rating), games=r.games)
            for i, (r, name) in enumerate(rows, start=1)
        ]

    @app.post("/games", status_code=201, response_model=GameState)
    def create_game(
        request: NewGame | None = None,
        user: User | None = Depends(current_user),
        db: Session = Depends(get_db),
    ) -> GameState:
        request = request or NewGame()
        # Only games against the AI are rated, so only they belong to an account.
        owner = user.id if user and request.mode == "ai" else None
        game = Game(
            board=Board(request.size),
            human=BLACK if request.mode == "local" else _COLORS[request.color],
            user_id=owner,
            mode=request.mode,
            scoring=request.scoring,
            komi=request.komi,
            score_check=request.score_check,
            level=request.level if request.size in EASY_SIMULATIONS else "medium",
            byo_periods=request.periods if request.minutes else 0,
            byo_seconds=request.period_seconds if request.minutes and request.periods else 0,
            left=dict.fromkeys(
                (BLACK, WHITE),
                float(request.minutes * 60 + request.periods * request.period_seconds),
            )
            if request.minutes
            else None,
            timer=timer,
        )
        seat_token = None
        if request.mode == "online":
            seat_token = new_token()
            if game.human == BLACK:
                game.black_seat = hash_token(seat_token)
            else:
                game.white_seat = hash_token(seat_token)
        game_id = uuid.uuid4().hex
        db.add(
            GameRecord(
                id=game_id,
                user_id=game.user_id,
                size=request.size,
                human=game.human,
                mode=game.mode,
                black_seat=game.black_seat,
                white_seat=game.white_seat,
                moves=[],
                scoring=game.scoring,
                komi=game.komi,
                score_check=game.score_check,
                level=game.level,
                byo_periods=game.byo_periods,
                byo_seconds=game.byo_seconds,
                black_left=game.left and game.left[BLACK],
                white_left=game.left and game.left[WHITE],
            )
        )
        db.commit()
        with cache_lock:
            remember(game_id, game)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            ai_move = apply_ai_turn(game)  # the AI opens when the human is white
            if game.left is not None and game.moves:
                game.turn_since = game.timer()
            save(db, game_id, game)
            viewer = game.human if request.mode == "online" else None
            return _state(game_id, game, ai_move, viewer=viewer, seat_token=seat_token)

    @app.post("/games/{game_id}/join", response_model=GameState)
    def join_game(game_id: str, db: Session = Depends(get_db)) -> GameState:
        """Take the free seat of an online game (this is what an invite link does)."""
        game = load_game(db, game_id)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            if game.mode != "online":
                raise HTTPException(status_code=409, detail="this game cannot be joined")
            if not _waiting(game):
                raise HTTPException(status_code=409, detail="this game is already full")
            token = new_token()
            color = -game.human
            record = db.get(GameRecord, game_id)
            if color == BLACK:
                game.black_seat = record.black_seat = hash_token(token)
            else:
                game.white_seat = record.white_seat = hash_token(token)
            db.commit()
            return _state(game_id, game, viewer=color, seat_token=token)

    @app.get("/games/{game_id}", response_model=GameState)
    def read_game(
        game_id: str,
        user: User | None = Depends(current_user),
        x_seat_token: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> GameState:
        game = load_game(db, game_id)
        authorize(game, user)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            tick(db, game_id, game)
            return _state(game_id, game, viewer=_seat_color(game, x_seat_token))

    @app.post("/games/{game_id}/move", response_model=GameState)
    def play_move(
        game_id: str,
        request: MoveRequest,
        user: User | None = Depends(current_user),
        x_seat_token: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> GameState:
        game = load_game(db, game_id)
        authorize(game, user)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            board = game.board
            viewer = _seat_color(game, x_seat_token)
            if game.mode == "online" and viewer is None:
                raise HTTPException(status_code=403, detail="you are not a player in this game")
            tick(db, game_id, game)
            if game.timed_out:
                return _state(game_id, game, viewer=viewer)  # the move came too late
            if game.over:
                raise HTTPException(status_code=409, detail="the game is over")
            if _waiting(game):
                raise HTTPException(status_code=409, detail="waiting for your friend to join")
            if game.mode == "local":
                color = board.to_play  # both players share the screen
            else:
                color = viewer if game.mode == "online" else game.human
            if board.to_play != color:
                raise HTTPException(status_code=409, detail="not your turn")
            point = PASS if request.is_pass else (request.row, request.col)
            try:
                board.play(point, color)
            except ValueError as error:
                raise HTTPException(status_code=400, detail=str(error)) from error
            game.moves.append(None if request.is_pass else [request.row, request.col])
            if game.draw_offer not in (None, color):
                game.draw_offer = None  # playing on turns the offer down
            press_clock(game, color)
            try:
                ai_move = apply_ai_turn(game)
            except Exception:
                forget(game_id)  # the move was not saved, so do not remember half of it
                raise
            if game.left is not None:
                # The computer's thinking costs nobody time.
                game.turn_since = None if game.over else game.timer()
            save(db, game_id, game)
            return _state(game_id, game, ai_move, viewer=viewer)

    @app.post("/games/{game_id}/resign", response_model=GameState)
    def resign(
        game_id: str,
        user: User | None = Depends(current_user),
        x_seat_token: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> GameState:
        """Give the game up. On a shared screen, whoever's turn it is resigns."""
        game = load_game(db, game_id)
        authorize(game, user)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            viewer = _seat_color(game, x_seat_token)
            if game.mode == "online" and viewer is None:
                raise HTTPException(status_code=403, detail="you are not a player in this game")
            if game.over:
                raise HTTPException(status_code=409, detail="the game is over")
            if _waiting(game):
                raise HTTPException(status_code=409, detail="waiting for your friend to join")
            if game.mode == "local":
                loser = game.board.to_play
            else:
                loser = viewer if game.mode == "online" else game.human
            tick(db, game_id, game)
            if not game.timed_out:
                game.resigned = _NAMES[loser]
                game.turn_since = None
            save(db, game_id, game)
            return _state(game_id, game, viewer=viewer)

    def drawer(game: Game, token: str | None) -> int | None:
        """Who is talking about a draw (None on a shared screen: both of them)."""
        if game.mode == "ai":
            raise HTTPException(status_code=409, detail="the computer does not agree draws")
        viewer = _seat_color(game, token)
        if game.mode == "online" and viewer is None:
            raise HTTPException(status_code=403, detail="you are not a player in this game")
        if game.over:
            raise HTTPException(status_code=409, detail="the game is over")
        if _waiting(game):
            raise HTTPException(status_code=409, detail="waiting for your friend to join")
        return viewer

    @app.post("/games/{game_id}/draw", response_model=GameState)
    def offer_draw(
        game_id: str,
        user: User | None = Depends(current_user),
        x_seat_token: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> GameState:
        """Offer a draw, or accept the other player's offer. On a shared screen
        both players are there, so it ends the game.
        """
        game = load_game(db, game_id)
        authorize(game, user)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            viewer = drawer(game, x_seat_token)
            tick(db, game_id, game)
            if not game.timed_out:
                if game.mode == "online" and game.draw_offer in (None, viewer):
                    game.draw_offer = viewer
                else:
                    game.drawn, game.draw_offer, game.turn_since = True, None, None
                    save(db, game_id, game)
            return _state(game_id, game, viewer=viewer)

    @app.post("/games/{game_id}/draw/decline", response_model=GameState)
    def decline_draw(
        game_id: str,
        user: User | None = Depends(current_user),
        x_seat_token: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> GameState:
        game = load_game(db, game_id)
        authorize(game, user)
        db.commit()  # hand the connection back: waiting must not hold one
        with game.lock:
            viewer = drawer(game, x_seat_token)
            game.draw_offer = None
            return _state(game_id, game, viewer=viewer)

    return app


def answer_a_pass(ai: AI) -> AI:
    """Pass back when the other side passed and ending the game now would win it."""

    def player(board: Board) -> Move:
        settled = int((board.grid != 0).sum()) >= board.size * 2  # not on an empty board
        if board.passes == 1 and settled and board.winner(KOMI) == board.to_play:
            return PASS
        return ai(board)

    return player


def _searching(table: dict[int, int]) -> AI:
    """Plain MCTS with its own number of simulations on the sizes listed."""

    def ai(board: Board) -> Move:
        count_ = table.get(board.size, DEFAULT_SIMULATIONS[board.size])
        return mcts_move(board, simulations=count_, komi=KOMI)

    return ai


def default_ai_from_env(simulations: int | None = None) -> AI | None:
    """The player for WEIQI_CHECKPOINT, or None if it is not set (plain MCTS).

    The network plays the sizes in NET_SIZES and plain MCTS plays the others.
    PyTorch is only imported when a checkpoint is set, so the server still runs
    without it installed.
    """
    if not os.environ.get("WEIQI_CHECKPOINT"):
        return None
    from weiqi_zero.net_ai import ai_from_env

    trained = ai_from_env(simulations={9: simulations}) if simulations else ai_from_env()

    def ai(board: Board) -> Move:
        return trained(board) if board.size in NET_SIZES else mcts_ai(board)

    return ai


def default_levels() -> dict[str, AI]:
    """The player for each level. With WEIQI_CHECKPOINT the network plays medium and hard.

    PyTorch is only imported when a checkpoint is set, so the server still runs
    without it installed.
    """
    strong = katago.from_env()
    if strong:
        players = katago.levels(strong)
        return {name: answer_a_pass(p) for name, p in players.items()}
    easy = _searching(EASY_SIMULATIONS)
    medium, hard = mcts_ai, _searching(HARD_SIMULATIONS)
    medium = default_ai_from_env(NET_SIMULATIONS["medium"]) or medium
    hard = default_ai_from_env(NET_SIMULATIONS["hard"]) or hard
    return {name: answer_a_pass(p) for name, p in
            (("easy", easy), ("medium", medium), ("hard", hard))}


# A KataGo of its own, so that judging a game never holds up one being played.
_analyst = katago.from_env()

app = create_app(
    analyst=_analyst.leads if _analyst else None,
    reviewer=_analyst.review_move if _analyst else None,
    database_url=os.environ.get("WEIQI_DATABASE_URL", "sqlite:///weiqi_zero.db"),
    opponent="KataGo" if os.environ.get("WEIQI_KATAGO_MODEL") else OWN_AI,
    ai_ratings=parse_ai_ratings(os.environ.get("WEIQI_AI_RATING", "")),
    news_fetch=fetch_url,
    docs=os.environ.get("WEIQI_DOCS") == "1",  # for development only
    origins=origins_from(os.environ.get("WEIQI_ALLOWED_ORIGINS", "")),
)
