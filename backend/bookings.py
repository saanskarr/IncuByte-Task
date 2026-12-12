from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .auth import Database, User
from .db import timestamp, write
from .events import Count, event_json, get_event

router = APIRouter(prefix="/api")


class TicketRequest(BaseModel):
    tickets: Count


BOOKINGS = """
    SELECT events.*, bookings.id AS booking_id, tickets, total_paise, booked_at, status
    FROM bookings JOIN events ON bookings.event_id = events.id
"""


def booking_json(row):
    return {"id": row["booking_id"], "tickets": row["tickets"], "total_price": row["total_paise"] / 100,
            "booked_at": row["booked_at"], "status": row["status"], "event": event_json(row)}


def find_booking(db, booking_id, user_id):
    row = db.execute(BOOKINGS + " WHERE bookings.id = ? AND bookings.user_id = ?", (booking_id, user_id)).fetchone()
    if row is None:
        raise HTTPException(404, "Booking not found.")
    return row


@router.post("/events/{event_id}/book", status_code=201)
def book(event_id: int, data: TicketRequest, db: Database, user: User):
    with write(db):
        event = get_event(db, event_id)
        now = timestamp()
        if event["starts_at"] <= now:
            raise HTTPException(409, "This event has already started.")
        if event["seats_available"] < data.tickets:
            raise HTTPException(409, "There are not enough seats available.")
        db.execute("UPDATE events SET seats_available = seats_available - ? WHERE id = ?", (data.tickets, event_id))
        result = db.execute("""
            INSERT INTO bookings(user_id, event_id, tickets, total_paise, booked_at, status)
            VALUES (?, ?, ?, ?, ?, 'confirmed')
        """, (user["id"], event_id, data.tickets, data.tickets * event["price_paise"], now))
        return booking_json(find_booking(db, result.lastrowid, user["id"]))


@router.get("/bookings/me")
def mine(db: Database, user: User):
    rows = db.execute(BOOKINGS + " WHERE bookings.user_id = ? ORDER BY bookings.id DESC", (user["id"],))
    return [booking_json(row) for row in rows]


@router.post("/bookings/{booking_id}/cancel")
def cancel(booking_id: int, db: Database, user: User):
    with write(db):
        booking = find_booking(db, booking_id, user["id"])
        if booking["status"] == "cancelled":
            raise HTTPException(409, "This booking has already been cancelled.")
        if booking["starts_at"] <= timestamp():
            raise HTTPException(409, "This event has already started.")
        db.execute("UPDATE bookings SET status = 'cancelled' WHERE id = ?", (booking_id,))
        db.execute("UPDATE events SET seats_available = seats_available + ? WHERE id = ?",
                   (booking["tickets"], booking["id"]))
        return booking_json(find_booking(db, booking_id, user["id"]))
