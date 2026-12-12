import json
import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

from zoneinfo import ZoneInfo

from fastapi import Request


def database_path():
    return Path(os.environ.get("HOUSE_LIST_DB", Path(__file__).resolve().parent / "data/tickets.sqlite3"))


def connect(path):
    db = sqlite3.connect(path, isolation_level=None, check_same_thread=False, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def add_starter_events(db):
    with write(db):
        # AUTOINCREMENT retains this row even after an organiser deletes every event.
        if db.execute("SELECT 1 FROM sqlite_sequence WHERE name = 'events'").fetchone():
            return
        programme = Path(__file__).resolve().parents[1] / "shared/programme.json"
        evening = datetime.now(ZoneInfo("Asia/Kolkata")).replace(hour=19, minute=30, second=0, microsecond=0)
        for event in json.loads(programme.read_text()):
            starts_at = timestamp(evening + timedelta(days=event["days_ahead"]))
            db.execute("""
                INSERT INTO events(event_code, name, venue, category, starts_at, price_paise, seats_available)
                VALUES (:event_code, :name, :venue, :category, :starts_at, :price_paise, :seats_available)
            """, {**event, "starts_at": starts_at, "price_paise": event["ticket_price"] * 100})


def initialize(path, *, starter_events=True):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript(Path(__file__).with_name("schema.sql").read_text())
        if starter_events:
            add_starter_events(db)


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
