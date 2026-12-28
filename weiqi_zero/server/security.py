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


# A few of the passwords attackers try first.
_COMMON = {
    "password", "password1", "password123", "12345678", "123456789",
    "1234567890", "qwerty123", "qwertyuiop", "iloveyou", "11111111",
    "abc12345", "letmein1", "sunshine1", "football1", "welcome1",
    "trustno1", "weiqi123",
}


def password_problem(username: str, password: str) -> str | None:
    """Why this password is too easy to guess, or None if it is acceptable."""
    lowered = password.lower()
    if lowered in _COMMON:
        return "that password is too common"
    if username.lower() in lowered:
        return "the password must not contain your username"
    if len(set(lowered)) < 4:
        return "use more different characters in the password"
    return None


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
            # Still full? Forget the oldest, so a flood cannot grow memory without end.
            while key not in self._failures and len(self._failures) >= self.MAX_KEYS:
                del self._failures[next(iter(self._failures))]
            self._failures.setdefault(key, []).append(self.clock())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


class Limits:
    """How often one address may do things. The counts live in memory."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self.rules = {
            "request": LoginLimiter(600, 60, clock),  # everything
            "register": LoginLimiter(10, 3600, clock),  # new accounts
            "game": LoginLimiter(60, 600, clock),  # new games (each is stored)
            "upload": LoginLimiter(30, 60, clock),  # .sgf files to replay
            "login-failed": LoginLimiter(20, 900, clock),  # across all usernames
            "login": LoginLimiter(30, 300, clock),  # each try costs a password hash
            "puzzle": LoginLimiter(120, 60, clock),
            "analyse": LoginLimiter(20, 600, clock),  # whole games judged by KataGo
            "review": LoginLimiter(120, 600, clock),  # single moves searched
        }

    def wait(self, rule: str, client: str) -> int:
        return self.rules[rule].retry_after(client)

    def count(self, rule: str, client: str) -> None:
        self.rules[rule].record_failure(client)
