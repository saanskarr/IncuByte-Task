import sqlite3
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints

from .auth import Admin, Database, User
from .db import timestamp, write

router = APIRouter(prefix="/api/events")
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Price = Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]
Count = Annotated[int, Field(strict=True, gt=0, le=1_000_000)]


class EventDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Label
    event_code: Label
    category: Label
    venue: Label
    ticket_price: Price
    starts_at: AwareDatetime

    def columns(self):
        return (self.name, self.event_code, self.category, self.venue,
                int(self.ticket_price * 100), timestamp(self.starts_at))


class NewEvent(EventDetails):
    seats_available: int = Field(strict=True, ge=0, le=1_000_000)


class AddSeats(BaseModel):
    seats: Count


def event_json(row):
    event = {key: row[key] for key in ("id", "event_code", "name", "venue", "category", "starts_at", "seats_available")}
    event["ticket_price"] = row["price_paise"] / 100
    return event


def get_event(db, event_id):
    row = db.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Event not found.")
    return row


@router.get("")
def upcoming(db: Database, user: User):
    rows = db.execute("SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at, id", (timestamp(),))
    return [event_json(row) for row in rows]


@router.get("/past")
def past_events(db: Database, admin: Admin):
    rows = db.execute("SELECT * FROM events WHERE starts_at <= ? ORDER BY starts_at DESC, id", (timestamp(),))
    return [event_json(row) for row in rows]


@router.get("/search")
def search(db: Database, user: User, name: str = "", venue: str = "", category: str = "",
           date_from: date | None = None, date_to: date | None = None, timezone: str = "UTC",
           min_price: Annotated[Price | None, Query()] = None,
           max_price: Annotated[Price | None, Query()] = None):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "End date must be on or after the start date.")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "Maximum price must be at least the minimum price.")
    try:
        zone = ZoneInfo(timezone)
    except (ValueError, ZoneInfoNotFoundError) as error:
        raise HTTPException(422, "Use a valid time zone.") from error
    clauses, params = ["starts_at > ?"], [timestamp()]
    for column, value in (("name", name), ("venue", venue), ("category", category)):
        if value.strip():
            clauses.append(f"instr(lower({column}), lower(?)) > 0")
            params.append(value.strip())
    if date_from and date_from > date.min:
        clauses.append("starts_at >= ?")
        params.append(timestamp(datetime.combine(date_from, time.min, zone)))
    if date_to and date_to < date.max:
        clauses.append("starts_at < ?")
        params.append(timestamp(datetime.combine(date_to + timedelta(days=1), time.min, zone)))
    for operator, price in ((">=", min_price), ("<=", max_price)):
        if price is not None:
            clauses.append(f"price_paise {operator} ?")
            params.append(int(price * 100))
    rows = db.execute("SELECT * FROM events WHERE " + " AND ".join(clauses) + " ORDER BY starts_at, id", params)
    return [event_json(row) for row in rows]


@router.post("", status_code=201)
def create(data: NewEvent, db: Database, admin: Admin):
    with write(db):
        if data.starts_at <= datetime.now(UTC):
            raise HTTPException(422, "Choose a future date and time for the new event.")
        try:
            result = db.execute("""
                INSERT INTO events(name,event_code,category,venue,price_paise,starts_at,seats_available)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (*data.columns(), data.seats_available))
        except sqlite3.IntegrityError as error:
            raise HTTPException(409, "Event code is already in use.") from error
        return event_json(get_event(db, result.lastrowid))


@router.put("/{event_id}")
def edit(event_id: int, data: EventDetails, db: Database, admin: Admin):
    with write(db):
        get_event(db, event_id)
        try:
            db.execute("""
                UPDATE events SET name=?, event_code=?, category=?, venue=?, price_paise=?, starts_at=?
                WHERE id=?
            """, (*data.columns(), event_id))
        except sqlite3.IntegrityError as error:
            raise HTTPException(409, "Event code is already in use.") from error
        return event_json(get_event(db, event_id))


@router.post("/{event_id}/add-seats")
def add_seats(event_id: int, data: AddSeats, db: Database, admin: Admin):
    with write(db):
        db.execute("UPDATE events SET seats_available = seats_available + ? WHERE id = ?", (data.seats, event_id))
        return event_json(get_event(db, event_id))


@router.delete("/{event_id}", status_code=204)
def delete(event_id: int, db: Database, admin: Admin):
    with write(db):
        get_event(db, event_id)
        try:
            db.execute("DELETE FROM events WHERE id = ?", (event_id,))
        except sqlite3.IntegrityError as error:
            raise HTTPException(409, "This event has booking history and cannot be deleted.") from error
    return Response(status_code=204)
