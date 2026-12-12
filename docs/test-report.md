# Booking test report

Verified locally on 13 December 2026 with Python 3.12.2, SQLite 3.46.0, Node.js 24.22.3 and headless Google Chrome.

| Check | Result |
| --- | --- |
| Backend API | 16 passed. Covers registration, authentication, admin permissions, unique event codes, search and local date boundaries, historical prices, capacity, cancellation ownership, past events and database persistence. A first sign-in sees three starter events, and restarts preserve both bookings and organiser deletions. |
| Concurrent writes | Included in the backend suite. Two requests competed for two remaining seats. One succeeded and the other received HTTP 409. Two cancellations then competed for that booking. Inventory was restored once. |
| Frontend unit tests | 6 passed. Covers ticket quantities, the event-start cutoff, cancellation controls, encoded filters, zero prices and browser time zones. |
| Live browser booking | Passed against FastAPI and a temporary on-disk SQLite database. An organiser created a two-seat event at ₹125.50 per ticket. A customer registered, signed in, searched, booked both seats and saw the event sell out. After a server restart the reservation still showed two tickets and ₹251. Cancellation changed its status and restored both seats. |
| Browser UI regression | Passed against API fixtures. Covered desktop and mobile preview, filtering, registration, booking, cancellation and admin controls for adding seats, editing, deleting and creating events. |
| Production frontend build | Passed with Vite. The live browser also checked the past-date warning and rescheduled a saved past event into the upcoming programme. It loaded the built assets directly from FastAPI. |

[Reproduce these checks](../README.md#run-the-tests)
