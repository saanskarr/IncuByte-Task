import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import UTC, datetime
from pathlib import Path

from fastapi import Request


def database_path():
    return Path(os.environ.get("HOUSE_LIST_DB", Path(__file__).resolve().parent / "data/tickets.sqlite3"))


def connect(path):
    db = sqlite3.connect(path, isolation_level=None, check_same_thread=False, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript(Path(__file__).with_name("schema.sql").read_text())


def connection(request: Request):
    with closing(connect(request.app.state.db_path)) as db:
        yield db


@contextmanager
def write(db):
    # Acquire the writer lock before reading availability or cancellation state.
    with db:
        db.execute("BEGIN IMMEDIATE")
        yield


def timestamp(value=None):
    return (value or datetime.now(UTC)).astimezone(UTC).isoformat(timespec="microseconds")
