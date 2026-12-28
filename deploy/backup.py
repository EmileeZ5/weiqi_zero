"""Copy the database safely while the server runs, keeping the last 14 days."""

import sqlite3
import sys
from datetime import date
from pathlib import Path


def backup(database: Path, folder: Path, keep: int = 14) -> Path:
    target = folder / f"weiqi-{date.today():%Y-%m-%d}.db"
    source, copy = sqlite3.connect(database), sqlite3.connect(target)
    with copy:
        source.backup(copy)
    source.close()
    copy.close()
    for old in sorted(folder.glob("weiqi-*.db"))[:-keep]:
        old.unlink()
    return target


if __name__ == "__main__":
    print(backup(Path(sys.argv[1]), Path(sys.argv[2])))
