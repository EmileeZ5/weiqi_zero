"""Tests for the nightly database copy used on the live server."""

import importlib.util
import sqlite3
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "backup", Path(__file__).parent.parent / "deploy" / "backup.py"
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def test_copies_the_database_and_drops_the_oldest(tmp_path):
    database = tmp_path / "weiqi.db"
    with sqlite3.connect(database) as db:
        db.execute("create table t (x)")
        db.execute("insert into t values (7)")
    for day in range(1, 4):
        (tmp_path / f"weiqi-2000-01-0{day}.db").write_bytes(b"")
    target = module.backup(database, tmp_path, keep=2)
    assert sqlite3.connect(target).execute("select x from t").fetchone() == (7,)
    assert sorted(p.name for p in tmp_path.glob("weiqi-*.db")) == [
        "weiqi-2000-01-03.db",
        target.name,
    ]
