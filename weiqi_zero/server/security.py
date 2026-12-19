"""Password hashing and login tokens."""

from __future__ import annotations

import hashlib
import math
import secrets
import threading
import time
from collections.abc import Callable

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    """Argon2 hash with a random salt built in. Never store the password itself."""
    return _hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Tokens are long and random, so a fast hash is enough here."""
    return hashlib.sha256(token.encode()).hexdigest()


class LoginLimiter:
    """Slows down password guessing.

    After `max_failures` wrong passwords for the same key within `window`
    seconds, further attempts are refused until the oldest failure ages out.
    The key is whatever the caller chooses (the server uses client address plus
    username, so one attacker cannot lock a real user out from elsewhere).
    State is kept in memory, so it is per server process and resets on restart.
    """

    MAX_KEYS = 10_000

    def __init__(
        self,
        max_failures: int = 5,
        window: float = 900.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.max_failures = max_failures
        self.window = window
        self.clock = clock
        self._failures: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def _recent(self, key: str) -> list[float]:
        cutoff = self.clock() - self.window
        recent = [t for t in self._failures.get(key, []) if t > cutoff]
        if recent:
            self._failures[key] = recent
        else:
            self._failures.pop(key, None)
        return recent

    def retry_after(self, key: str) -> int:
        """Seconds until another attempt is allowed (0 if allowed now)."""
        with self._lock:
            recent = self._recent(key)
            if len(recent) < self.max_failures:
                return 0
            return max(1, math.ceil(recent[0] + self.window - self.clock()))

    def record_failure(self, key: str) -> None:
        with self._lock:
            if len(self._failures) >= self.MAX_KEYS:
                for old in list(self._failures):  # drop keys whose failures all aged out
                    self._recent(old)
            self._recent(key)
            self._failures.setdefault(key, []).append(self.clock())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
