"""Database tables (SQLAlchemy). SQLite for local use; set another URL to use
Postgres or similar in production.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Engine,
    ForeignKey,
    String,
    UniqueConstraint,
    create_engine,
    event,
    inspect,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.pool import StaticPool

START_RATING = 1200.0


def utcnow() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)  # stored lower-case
    password_hash: Mapped[str] = mapped_column(String(255))
    bio: Mapped[str] = mapped_column(String(160), default="")
    avatar: Mapped[int] = mapped_column(default=0)  # which kitten; 0: their initial
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class AuthToken(Base):
    """A login session. Only a hash of the token is stored, so a leaked
    database does not leak working logins.
    """

    __tablename__ = "auth_tokens"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class Rating(Base):
    """One Elo rating per user and board size."""

    __tablename__ = "ratings"
    __table_args__ = (UniqueConstraint("user_id", "size"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    size: Mapped[int]
    rating: Mapped[float] = mapped_column(default=START_RATING)
    games: Mapped[int] = mapped_column(default=0)


class GameRecord(Base):
    """A game, stored as its list of moves ([row, col] or null for a pass).
    Replaying the moves rebuilds the exact position, including ko state.
    """

    __tablename__ = "games"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    size: Mapped[int]
    human: Mapped[int]  # 1 black, -1 white (in an online game: the creator's colour)
    mode: Mapped[str] = mapped_column(String(8), default="ai")  # ai, local or online
    black_seat: Mapped[str | None] = mapped_column(String(64))  # hash of the seat token
    white_seat: Mapped[str | None] = mapped_column(String(64))
    moves: Mapped[list] = mapped_column(JSON, default=list)
    over: Mapped[bool] = mapped_column(default=False)
    winner: Mapped[str | None] = mapped_column(String(5))
    rating_delta: Mapped[float | None]
    scoring: Mapped[str] = mapped_column(String(8), default="chinese")
    resigned: Mapped[str | None] = mapped_column(String(5))  # who gave up, if anyone
    drawn: Mapped[bool] = mapped_column(default=False)
    komi: Mapped[float | None]  # None: the usual komi for the counting rules
    score_check: Mapped[bool] = mapped_column(default=True)  # may the score be seen mid-game?
    level: Mapped[str] = mapped_column(String(6), default="medium")  # the computer's strength
    # Unused since byo-yomi replaced it. Kept because older databases require a value.
    increment: Mapped[int] = mapped_column(default=0)
    byo_periods: Mapped[int] = mapped_column(default=0)  # byo-yomi periods after main time
    byo_seconds: Mapped[int] = mapped_column(default=0)  # length of each period
    black_left: Mapped[float | None]  # seconds left; None: a game without a clock
    white_left: Mapped[float | None]
    turn_since: Mapped[float | None]  # epoch seconds when the running clock started
    timed_out: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    finished_at: Mapped[datetime | None]


# Columns added after the first release. create_all only makes missing tables, so
# a database made by an older version gets these added in place.
_NEW_COLUMNS = {
    "users": {
        "bio": "VARCHAR(160) NOT NULL DEFAULT ''",
        "avatar": "INTEGER NOT NULL DEFAULT 0",
    },
    "games": {
        "mode": "VARCHAR(8) NOT NULL DEFAULT 'ai'",
        "black_seat": "VARCHAR(64)",
        "white_seat": "VARCHAR(64)",
        "scoring": "VARCHAR(8) NOT NULL DEFAULT 'chinese'",
        "resigned": "VARCHAR(5)",
        "komi": "FLOAT",
        "score_check": "BOOLEAN NOT NULL DEFAULT 1",
        "level": "VARCHAR(6) NOT NULL DEFAULT 'medium'",
        "increment": "INTEGER NOT NULL DEFAULT 0",
        "byo_periods": "INTEGER NOT NULL DEFAULT 0",
        "byo_seconds": "INTEGER NOT NULL DEFAULT 0",
        "black_left": "FLOAT",
        "white_left": "FLOAT",
        "turn_since": "FLOAT",
        "timed_out": "BOOLEAN NOT NULL DEFAULT 0",
        "drawn": "BOOLEAN NOT NULL DEFAULT 0",
    }
}


def _add_missing_columns(engine: Engine) -> None:
    inspector = inspect(engine)
    with engine.begin() as connection:
        for table, columns in _NEW_COLUMNS.items():
            if not inspector.has_table(table):
                continue
            have = {column["name"] for column in inspector.get_columns(table)}
            for name, definition in columns.items():
                if name not in have:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))


def _write_ahead(connection, _record) -> None:
    """Let people read the database while someone else is writing to it."""
    connection.execute("PRAGMA journal_mode=WAL")


def make_engine(url: str) -> Engine:
    """Create the engine and any missing tables."""
    if url.startswith("sqlite"):
        options: dict = {"connect_args": {"check_same_thread": False}}
        in_memory = url in ("sqlite://", "sqlite:///:memory:")
        if in_memory:
            options["poolclass"] = StaticPool  # one shared in-memory database
        else:
            # One connection for every thread the server has, so none waits for another.
            options.update(pool_size=20, max_overflow=40)
            options["connect_args"]["timeout"] = 15  # seconds to wait for another writer
        engine = create_engine(url, **options)
        if not in_memory:
            event.listen(engine, "connect", _write_ahead)
    else:
        engine = create_engine(url)
    Base.metadata.create_all(engine)
    _add_missing_columns(engine)
    return engine


def make_sessions(engine: Engine) -> sessionmaker:
    return sessionmaker(engine, expire_on_commit=False)


def delete_user(db, user_id: int) -> None:
    """Remove an account and everything stored about it. The caller commits."""
    for table in (GameRecord, Rating, AuthToken):
        db.query(table).filter(table.user_id == user_id).delete()
    db.query(User).filter(User.id == user_id).delete()
