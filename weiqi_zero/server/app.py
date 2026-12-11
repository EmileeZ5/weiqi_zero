"""FastAPI server: play a game of Go against the MCTS engine.

Games live in memory, so they disappear when the server restarts. A database
comes later, with accounts and ratings.

Run it with:  uvicorn weiqi_zero.server.app:app --reload
"""

from __future__ import annotations

import threading
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, model_validator

from weiqi_zero.engine.board import BLACK, PASS, WHITE, Board
from weiqi_zero.mcts import Move, mcts_move

KOMI = 7.5

# How many MCTS simulations the AI gets per move. Bigger boards get fewer so a
# reply stays reasonably quick. Raise these when search gets faster.
DEFAULT_SIMULATIONS = {9: 200, 13: 60, 19: 25}

AI = Callable[[Board], Move]

_NAMES = {BLACK: "black", WHITE: "white"}
_COLORS = {"black": BLACK, "white": WHITE}


class NewGame(BaseModel):
    size: Literal[9, 13, 19] = 9
    color: Literal["black", "white"] = "black"  # the human's colour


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


@dataclass
class Game:
    board: Board
    human: int
    lock: threading.Lock = field(default_factory=threading.Lock)


def _played(move: Move) -> PlayedMove:
    if move is PASS:
        return PlayedMove(row=None, col=None, is_pass=True)
    return PlayedMove(row=move[0], col=move[1], is_pass=False)


def _state(game_id: str, game: Game, ai_move: Move | str = "none") -> GameState:
    board = game.board
    black, white = board.score()
    over = board.is_over()
    return GameState(
        id=game_id,
        size=board.size,
        board=board.grid.tolist(),
        human=_NAMES[game.human],
        to_play=_NAMES[board.to_play],
        over=over,
        score=Score(black=black, white=white),
        winner=_NAMES[board.winner(KOMI)] if over else None,
        ai_move=None if isinstance(ai_move, str) else _played(ai_move),
    )


def create_app(ai: AI | None = None) -> FastAPI:
    """Build the app. Pass `ai` (a function Board -> move) to replace the
    default MCTS player, which tests do to stay fast.
    """

    def default_ai(board: Board) -> Move:
        return mcts_move(board, simulations=DEFAULT_SIMULATIONS[board.size], komi=KOMI)

    choose_move = ai or default_ai
    games: dict[str, Game] = {}

    app = FastAPI(title="weiqi_zero")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://localhost:3000"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def ai_turn(game: Game) -> Move | str:
        """Let the AI move if the game is running and it is its turn."""
        board = game.board
        if board.is_over() or board.to_play == game.human:
            return "none"
        move = choose_move(board)
        board.play(move, board.to_play)
        return move

    def get_game(game_id: str) -> Game:
        game = games.get(game_id)
        if game is None:
            raise HTTPException(status_code=404, detail="no such game")
        return game

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/games", status_code=201, response_model=GameState)
    def create_game(request: NewGame | None = None) -> GameState:
        request = request or NewGame()
        game = Game(board=Board(request.size), human=_COLORS[request.color])
        game_id = uuid.uuid4().hex[:12]
        games[game_id] = game
        with game.lock:
            ai_move = ai_turn(game)  # the AI opens when the human is white
            return _state(game_id, game, ai_move)

    @app.get("/games/{game_id}", response_model=GameState)
    def read_game(game_id: str) -> GameState:
        game = get_game(game_id)
        with game.lock:
            return _state(game_id, game)

    @app.post("/games/{game_id}/move", response_model=GameState)
    def play_move(game_id: str, request: MoveRequest) -> GameState:
        game = get_game(game_id)
        with game.lock:
            board = game.board
            if board.is_over():
                raise HTTPException(status_code=409, detail="the game is over")
            if board.to_play != game.human:
                raise HTTPException(status_code=409, detail="not your turn")
            point = PASS if request.is_pass else (request.row, request.col)
            try:
                board.play(point, game.human)
            except ValueError as error:
                raise HTTPException(status_code=400, detail=str(error)) from error
            return _state(game_id, game, ai_turn(game))

    return app


app = create_app()
