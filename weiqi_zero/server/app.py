"""FastAPI server: play Go against the MCTS engine, with accounts and ranking.

Games are saved in a database as lists of moves, so they survive a restart.
Logged-in players get an Elo rating per board size; guests can play unrated.

Run it with:  uvicorn weiqi_zero.server.app:app --reload
Set WEIQI_DATABASE_URL to use a database other than ./weiqi_zero.db.
"""

from __future__ import annotations

import os
import threading
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.mcts import Move, mcts_move
from weiqi_zero.server.db import (
    START_RATING,
    AuthToken,
    GameRecord,
    Rating,
    User,
    make_engine,
    make_sessions,
    utcnow,
)
from weiqi_zero.server.ratings import AI_RATING, new_rating, parse_ai_ratings
from weiqi_zero.server.security import (
    LoginLimiter,
    hash_password,
    hash_token,
    new_token,
    verify_password,
)

KOMI = 7.5
SIZES = (9, 13, 19)

# How many MCTS simulations the AI gets per move. Bigger boards get fewer so a
# reply stays reasonably quick. Raise these when search gets faster.
DEFAULT_SIMULATIONS = {9: 200, 13: 60, 19: 25}
# A trained network is only used on the sizes it learned; the rest get plain MCTS.
NET_SIZES = (9,)
TOKEN_LIFETIME = timedelta(days=30)

AI = Callable[[Board], Move]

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


class GameState(BaseModel):
    id: str
    size: int
    board: list[list[int]]  # 0 empty, 1 black, -1 white
    human: str
    to_play: str
    over: bool
    score: Score
    winner: str | None
    ai_move: PlayedMove | None
    last_move: PlayedMove | None  # the most recent move by either side
    mode: str
    you: str | None  # "black", "white", "both" (shared screen) or None (watching)
    waiting: bool  # online game still waiting for the friend to join
    seat_token: str | None  # only given out once, when a seat is created or taken
    rated: bool  # True when the game belongs to a logged-in player
    rating_change: float | None  # set once a rated game has finished


class Register(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_]{3,32}$")
    password: str = Field(min_length=8, max_length=128)


class Login(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


class Account(BaseModel):
    username: str
    ratings: dict[int, int]  # board size -> rating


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
    lock: threading.Lock = field(default_factory=threading.Lock)


def replay(size: int, moves: list) -> Board:
    """Rebuild a position from its moves. Black moves first, then alternate."""
    board = Board(size)
    color = BLACK
    for move in moves:
        board.play(PASS if move is None else (move[0], move[1]), color)
        color = -color
    return board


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
    black, white = board.score()
    over = board.is_over()
    return GameState(
        id=game_id,
        size=board.size,
        board=board.grid.tolist(),
        human="both" if game.mode == "local" else _NAMES[game.human],
        to_play=_NAMES[board.to_play],
        over=over,
        score=Score(black=black, white=white),
        winner=_NAMES[board.winner(KOMI)] if over else None,
        ai_move=None if isinstance(ai_move, str) else _played(ai_move),
        last_move=_last_move(game),
        mode=game.mode,
        you=_you(game, viewer),
        waiting=_waiting(game),
        seat_token=seat_token,
        rated=game.user_id is not None,
        rating_change=None if game.rating_change is None else round(game.rating_change, 1),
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
    return Account(username=user.username, ratings=ratings)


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

    choose_move = ai or mcts_ai
    engine = make_engine(database_url)
    sessions = make_sessions(engine)
    cache: dict[str, Game] = {}  # games in memory; the database is the source of truth
    cache_lock = threading.Lock()

    app = FastAPI(title="weiqi_zero")
    app.state.sessions = sessions
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://localhost:3000"],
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
        return AuthResponse(token=token, username=account.username, ratings=account.ratings)

    # --------------------------------------------------------- game logic

    def load_game(db: Session, game_id: str) -> Game:
        with cache_lock:
            game = cache.get(game_id)
            if game is not None:
                return game
            record = db.get(GameRecord, game_id)
            if record is None:
                raise HTTPException(status_code=404, detail="no such game")
            game = Game(
                board=replay(record.size, record.moves),
                human=record.human,
                user_id=record.user_id,
                mode=record.mode,
                black_seat=record.black_seat,
                white_seat=record.white_seat,
                moves=list(record.moves),
                rating_change=record.rating_delta,
            )
            cache[game_id] = game
            return game

    def authorize(game: Game, user: User | None) -> None:
        if game.user_id is None:
            return  # guest games are open to whoever has the id
        if user is None:
            raise HTTPException(status_code=401, detail="log in to play this game")
        if user.id != game.user_id:
            raise HTTPException(status_code=403, detail="this is not your game")

    def apply_ai_turn(game: Game) -> Move | str:
        """Let the AI move if the game is running and it is its turn."""
        board = game.board
        if game.mode != "ai" or board.is_over() or board.to_play == game.human:
            return "none"
        move = choose_move(board)
        board.play(move, board.to_play)
        game.moves.append(None if move is PASS else [move[0], move[1]])
        return move

    def save(db: Session, game_id: str, game: Game) -> None:
        """Write the moves to the database, and rate the game when it ends."""
        record = db.get(GameRecord, game_id)
        record.moves = list(game.moves)
        if game.board.is_over() and not record.over:
            record.over = True
            winner = game.board.winner(KOMI)
            record.winner = _NAMES[winner]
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
                rating.rating = new_rating(before, ai_ratings.get(record.size, AI_RATING), score)
                rating.games += 1
                record.rating_delta = rating.rating - before
                game.rating_change = record.rating_delta
        db.commit()

    # ------------------------------------------------------------ routes

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/auth/register", status_code=201, response_model=AuthResponse)
    def register(request: Register, db: Session = Depends(get_db)) -> AuthResponse:
        username = request.username.lower()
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
        client = http_request.client.host if http_request.client else "unknown"
        key = f"{client}|{request.username.lower()}"
        wait = limiter.retry_after(key)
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
                created_at=r.created_at.isoformat(),
            )
            for r in records
        ]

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
            )
        )
        db.commit()
        with cache_lock:
            cache[game_id] = game
        with game.lock:
            ai_move = apply_ai_turn(game)  # the AI opens when the human is white
            save(db, game_id, game)
            viewer = game.human if request.mode == "online" else None
            return _state(game_id, game, ai_move, viewer=viewer, seat_token=seat_token)

    @app.post("/games/{game_id}/join", response_model=GameState)
    def join_game(game_id: str, db: Session = Depends(get_db)) -> GameState:
        """Take the free seat of an online game (this is what an invite link does)."""
        game = load_game(db, game_id)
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
        with game.lock:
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
        with game.lock:
            board = game.board
            viewer = _seat_color(game, x_seat_token)
            if game.mode == "online" and viewer is None:
                raise HTTPException(status_code=403, detail="you are not a player in this game")
            if board.is_over():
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
            ai_move = apply_ai_turn(game)
            save(db, game_id, game)
            return _state(game_id, game, ai_move, viewer=viewer)

    return app


def default_ai_from_env() -> AI | None:
    """The player for WEIQI_CHECKPOINT, or None if it is not set (plain MCTS).

    The network plays the sizes in NET_SIZES and plain MCTS plays the others.
    PyTorch is only imported when a checkpoint is set, so the server still runs
    without it installed.
    """
    if not os.environ.get("WEIQI_CHECKPOINT"):
        return None
    from weiqi_zero.net_ai import ai_from_env

    trained = ai_from_env()

    def ai(board: Board) -> Move:
        return trained(board) if board.size in NET_SIZES else mcts_ai(board)

    return ai


app = create_app(
    ai=default_ai_from_env(),
    database_url=os.environ.get("WEIQI_DATABASE_URL", "sqlite:///weiqi_zero.db"),
    ai_ratings=parse_ai_ratings(os.environ.get("WEIQI_AI_RATING", "")),
)
