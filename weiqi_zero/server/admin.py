"""Remove things people should not have posted.

    python -m weiqi_zero.server.admin delete-user NAME
    python -m weiqi_zero.server.admin clear-bio NAME
    python -m weiqi_zero.server.admin delete-game ID

It uses the same database as the server (WEIQI_DATABASE_URL). Restart the
server afterwards, so nothing it remembers is left behind.
"""

from __future__ import annotations

import argparse
import os
import sys

from weiqi_zero.server.db import GameRecord, User, delete_user, make_engine, make_sessions


def main(arguments: list[str] | None = None, database_url: str | None = None) -> int:
    parser = argparse.ArgumentParser(description="Remove abusive accounts, bios or games.")
    parser.add_argument("action", choices=["delete-user", "clear-bio", "delete-game"])
    parser.add_argument("name", help="a username, or a game id")
    args = parser.parse_args(arguments)
    url = database_url or os.environ.get("WEIQI_DATABASE_URL", "sqlite:///weiqi_zero.db")

    with make_sessions(make_engine(url))() as db:
        if args.action == "delete-game":
            found = db.get(GameRecord, args.name)
            if found:
                db.delete(found)
        else:
            found = db.query(User).filter(User.username == args.name.lower()).one_or_none()
            if found and args.action == "clear-bio":
                found.bio = ""
            elif found:
                delete_user(db, found.id)
        if not found:
            print(f"Nothing called {args.name!r}.")
            return 1
        db.commit()
    print("Done.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
