from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.manage import promote


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "tickets.sqlite3"


@pytest.fixture
def client(db_path):
    with TestClient(create_app(db_path, starter_events=False)) as api:
        yield api


def account(client, email):
    credentials = {"email": email, "password": "local-test-password"}
    assert client.post("/api/auth/register", json=credentials).status_code == 201
    session = client.post("/api/auth/login", json=credentials).json()
    assert session["user"]["role"] == "user"
    return {"Authorization": "Bearer " + session["access_token"]}


@pytest.fixture
def customer(client):
    return account(client, "customer@example.com")


@pytest.fixture
def admin(client, db_path):
    headers = account(client, "organiser@example.com")
    promote(db_path, "organiser@example.com")
    return headers


@pytest.fixture
def details():
    return dict(event_code="LIVE", name="Late Set", venue="Studio", category="Concert",
                starts_at=(datetime.now(UTC) + timedelta(days=5)).isoformat(),
                ticket_price=12.35, seats_available=2)


@pytest.fixture
def event(client, admin, details):
    result = client.post("/api/events", headers=admin, json=details)
    assert result.status_code == 201, result.text
    return result.json()["id"]


def test_access_and_registration(client, customer, details):
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events", headers={"Authorization": "Bearer expired"}).status_code == 401
    assert client.post("/api/events", headers=customer, json=details).status_code == 403
    credentials = {"email": "CUSTOMER@example.com", "password": "another-password"}
    assert client.post("/api/auth/register", json=credentials).status_code == 409
    assert client.post("/api/auth/login", json=credentials).status_code == 401
    assert client.post("/api/auth/register", json={**credentials, "role": "admin"}).status_code == 422


def test_booking_price_ownership_cancellation_and_persistence(client, db_path, event, details, admin, customer):
    url = f"/api/events/{event}"
    booked = client.post(url + "/book", headers=customer, json={"tickets": 2})
    assert booked.status_code == 201
    reservation = booked.json()
    assert reservation["total_price"] == 24.70
    assert reservation["booked_at"] and reservation["event"]["seats_available"] == 0
    assert client.post(url + "/book", headers=customer, json={"tickets": 1}).status_code == 409
    update = {k: v for k, v in details.items() if k != "seats_available"}
    assert client.put(url, headers=admin, json={**update, "ticket_price": 90}).is_success
    assert client.delete(url, headers=admin).status_code == 409
    cancellation = f"/api/bookings/{reservation['id']}/cancel"
    assert client.get("/api/bookings/me", headers=admin).json() == []
    assert client.post(cancellation, headers=admin).status_code == 404
    with TestClient(create_app(db_path)) as reopened:
        saved, = reopened.get("/api/bookings/me", headers=customer).json()
        assert saved["status"] == "confirmed" and saved["total_price"] == 24.70
        assert reopened.post(cancellation, headers=customer).json()["status"] == "cancelled"
        assert reopened.post(cancellation, headers=customer).status_code == 409
        assert reopened.get("/api/events", headers=customer).json()[0]["seats_available"] == 2


@pytest.mark.parametrize("count", [0, -1, 1.2, True, "2", 3])
def test_invalid_quantities_leave_inventory_intact(client, event, customer, count):
    response = client.post(f"/api/events/{event}/book", headers=customer, json={"tickets": count})
    assert response.status_code in (409, 422)
    assert client.get("/api/events", headers=customer).json()[0]["seats_available"] == 2
    assert client.get("/api/bookings/me", headers=customer).json() == []


def test_started_event_cannot_be_booked_or_cancelled(client, admin, customer, event, details):
    url = f"/api/events/{event}"
    reservation = client.post(url + "/book", headers=customer, json={"tickets": 1}).json()
    update = {k: v for k, v in details.items() if k != "seats_available"}
    update["starts_at"] = (datetime.now(UTC) - timedelta(seconds=1)).isoformat()
    assert client.put(url, headers=admin, json=update).is_success
    assert client.get("/api/events", headers=customer).json() == []
    assert client.post(url + "/book", headers=customer, json={"tickets": 1}).status_code == 409
    assert client.post(f"/api/bookings/{reservation['id']}/cancel", headers=customer).status_code == 409


def test_event_admin_and_search(client, admin, event, details):
    assert client.post("/api/events", headers=admin, json=details).status_code == 409
    second = client.post("/api/events", headers=admin, json={**details, "event_code": "OTHER", "ticket_price": 0}).json()["id"]
    update = {k: v for k, v in details.items() if k != "seats_available"}
    assert client.put(f"/api/events/{second}", headers=admin, json=update).status_code == 409
    assert client.post(f"/api/events/{event}/add-seats", headers=admin, json={"seats": 4}).json()["seats_available"] == 6
    assert client.delete(f"/api/events/{second}", headers=admin).status_code == 204
    day = details["starts_at"][:10]
    query = dict(name="late", venue="STUDIO", category="concert", min_price="12.35", max_price="12.35", date_from=day, date_to=day)
    assert [r["id"] for r in client.get("/api/events/search", headers=admin, params=query).json()] == [event]
    for key, value in (("name", "unlisted"), ("max_price", "0"), ("date_to", "2000-01-01")):
        assert client.get("/api/events/search", headers=admin, params={key: value}).json() == []


def test_competing_requests_cannot_double_sell_or_double_refund(client, customer, event):
    def race(path, body=None):
        barrier = Barrier(2)
        def post():
            barrier.wait(timeout=10)
            return client.post(path, headers=customer, json=body)
        with ThreadPoolExecutor(max_workers=2) as pool:
            return list(pool.map(lambda _: post(), range(2)))

    responses = race(f"/api/events/{event}/book", {"tickets": 2})
    assert sorted(r.status_code for r in responses) == [201, 409]
    booking, = client.get("/api/bookings/me", headers=customer).json()
    responses = race(f"/api/bookings/{booking['id']}/cancel")
    assert sorted(r.status_code for r in responses) == [200, 409]
    assert client.get("/api/events", headers=customer).json()[0]["seats_available"] == 2


def test_date_filter_matches_local_calendar(client, admin, details):
    day = (datetime.now(UTC) + timedelta(days=10)).replace(hour=20, minute=0)
    event = client.post("/api/events", headers=admin, json={**details, "starts_at": day.isoformat()}).json()
    local_day = (day + timedelta(days=1)).date().isoformat()
    query = {"date_from": local_day, "date_to": local_day, "timezone": "Asia/Kolkata"}
    matches = client.get("/api/events/search", params=query, headers=admin).json()
    assert [item["id"] for item in matches] == [event["id"]]


def test_failed_admin_changes_leave_event_intact(client, customer, event, details):
    url = f"/api/events/{event}"
    update = {k: v for k, v in details.items() if k != "seats_available"}
    assert client.put(url, json=update, headers=customer).status_code == 403
    assert client.delete(url, headers=customer).status_code == 403
    assert client.post(url + "/add-seats", json={"seats": 25}, headers=customer).status_code == 403
    assert client.get("/api/events", headers=customer).json()[0]["seats_available"] == 2


def test_first_sign_in_has_bookable_events_and_restarts_keep_inventory(db_path):
    with TestClient(create_app(db_path)) as api:
        user = account(api, "first-customer@example.com")
        events = api.get("/api/events", headers=user).json()
        assert len(events) == 3
        jazz = next(event for event in events if event["name"] == "After Hours Jazz Club")
        assert api.post(f"/api/events/{jazz['id']}/book", headers=user, json={"tickets": 1}).status_code == 201

    with TestClient(create_app(db_path)) as reopened:
        events = reopened.get("/api/events", headers=user).json()
        assert len(events) == 3
        assert next(event for event in events if event["id"] == jazz["id"])["seats_available"] == jazz["seats_available"] - 1


def test_removing_all_events_keeps_programme_empty_on_restart(db_path):
    with TestClient(create_app(db_path)) as api:
        user = account(api, "organiser@example.com")
        promote(db_path, "organiser@example.com")
        events = api.get("/api/events", headers=user).json()
        assert events
        for event in events:
            assert api.delete(f"/api/events/{event['id']}", headers=user).status_code == 204
    with TestClient(create_app(db_path)) as reopened:
        assert reopened.get("/api/events", headers=user).json() == []


def test_create_requires_future_date_and_admin_can_reschedule_old_record(client, admin, customer, details, event):
    past = (datetime.now(UTC) - timedelta(days=1)).isoformat()
    result = client.post("/api/events", headers=admin, json={**details, "event_code": "PAST", "starts_at": past})
    assert result.status_code == 422
    editable = {key: value for key, value in details.items() if key != "seats_available"}
    url = f"/api/events/{event}"
    assert client.put(url, headers=admin, json={**editable, "starts_at": past}).is_success
    assert client.get("/api/events/past", headers=customer).status_code == 403
    assert [row["id"] for row in client.get("/api/events/past", headers=admin).json()] == [event]
    assert client.put(url, headers=admin, json=editable).is_success
    assert client.get("/api/events/past", headers=admin).json() == []
    assert [row["id"] for row in client.get("/api/events", headers=customer).json()] == [event]
