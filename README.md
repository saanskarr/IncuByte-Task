# House List

House List is an event ticket booking app built with React, FastAPI and file-backed SQLite. Visitors can browse a sample programme. Signed-in users can search live events, reserve tickets and cancel upcoming bookings. Organisers can create and edit events, add inventory and remove events with no booking history.

![House List sample programme on desktop](docs/programme.png)

[Mobile preview](docs/mobile.png) · [Test report](docs/test-report.md)

## Run locally

Use Python 3.11+ and Node.js 22.12+ with npm. From the repository root on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [House List](http://127.0.0.1:8000) or the [interactive API docs](http://127.0.0.1:8000/docs). FastAPI serves the built frontend and API on the same origin. The first start creates `backend/data/tickets.sqlite3`. Set `HOUSE_LIST_DB` to choose another file and use that same setting for the admin command. SQLite files and credentials stay out of Git.

### Create the first event

1. Register an organiser account in the app. In another terminal, activate the virtual environment and grant that registered email admin access from the project root:
   ```sh
   python -m backend.manage your-email@example.com
   ```
2. Sign in as the organiser, choose **Add event**, and enter the venue, time, price and available seats. A database that has never held events starts with the three sample listings. Two accept bookings immediately. Their dates and seat counts are stored in SQLite.
3. Sign out and register a separate customer account. Sign in, book tickets, then open **My bookings** to see the reservation or cancel it before the event starts.

For frontend development, keep FastAPI running and run `npm --prefix frontend run dev` in a second terminal. Vite forwards `/api` to FastAPI on port 8000. To change the development API address, set `API_ORIGIN` in `frontend/.env.local` and restart Vite.

## Booking and storage rules

SQLite stores prices in paise and records the total at purchase. Each booking or cancellation takes a SQLite write lock before checking the event and changing inventory. The booking record and seat count commit together. Two customers competing for the last seats can produce only one successful reservation. The same booking can return its seats once.

Passwords use Argon2id. The server issues random bearer tokens with a 24-hour expiry and stores their hashes. Roles and booking ownership are checked on the server for every protected action. Event codes are unique without regard to case. Events with booking history stay in the database so customers retain their records.

## API contract

| Method and route | Request or response used by the frontend |
| --- | --- |
| POST /api/auth/register | JSON with email and password. A successful response opens the sign-in form. |
| POST /api/auth/login | JSON with email and password. Returns a JSON object with access_token and user.role. The admin role is named admin. |
| GET /api/events | Returns an array of upcoming event objects. |
| GET /api/events/past | Admin-only list of events that have already started. Use **Programme → Show past events → Edit event** to correct a saved start time. |
| GET /api/events/search | Same response. Optional parameters are name, venue, category, date_from, date_to, min_price and max_price. Dates use YYYY-MM-DD and an optional IANA timezone (UTC by default). |
| POST /api/events | Sends event_code, name, venue, category, starts_at, ticket_price and seats_available. |
| PUT /api/events/{id} | Sends the editable event fields. Seat changes use the dedicated add-seats action. |
| DELETE /api/events/{id} | Accepts a successful JSON response or HTTP 204. |
| POST /api/events/{id}/book | Sends a positive integer in tickets. |
| POST /api/events/{id}/add-seats | Sends a positive integer in seats. |
| GET /api/bookings/me | Returns an array of booking objects with an embedded event. |
| POST /api/bookings/{id}/cancel | Sends an empty request body. |

An event response includes id, event_code, name, venue, category, starts_at, ticket_price and seats_available. The optional image_url overrides the category artwork. A booking includes id, event, tickets, total_price, booked_at and status. The client understands confirmed and cancelled. It displays timestamps in the viewer's local time and prices in Indian rupees. Return timestamps with an explicit timezone offset and prices in major currency units. Return the original total price stored on each booking.

Protected requests carry an Authorization bearer token. The client keeps its session in the current tab's session storage and clears it on sign-out or a protected endpoint's 401. Business errors can use a FastAPI detail string or validation-error array. Successful operations accept JSON or HTTP 204.

## Run the tests

From the project root, activate the Python environment, install the development requirements and run:

```sh
python -m pytest -q backend/tests
npm --prefix frontend test
npm --prefix frontend run test:live
```

The live check requires Google Chrome. It builds the frontend, starts FastAPI on a free loopback port with a temporary SQLite file, drives the admin and customer screens, restarts the server and checks cancellation. It removes the test database when it finishes. Set `PYTHON` if the server should use a different interpreter.

The separate fixture-based browser suite covers responsive layout and additional admin controls. Start Vite on port 4197 with `npm --prefix frontend run dev -- --host 127.0.0.1 --port 4197 --strictPort`, then run `npm --prefix frontend run test:ui`. Set `CAPTURE_SCREENSHOTS=1` when running that suite to refresh the preview images.

## My AI Usage

I chose FastAPI for the backend and image-led event cards for the programme. I first asked Codex to build the React frontend. Once I could try the screens, I asked it to design and implement the booking API, store the data in SQLite, and connect the frontend to it. Codex also wrote the automated tests and setup instructions. I used ImageGen through Codex for the event artwork. [Artwork brief](docs/artwork-prompt.md)

I reviewed the generated code and tested the app as both a customer and an organiser. In one test, I submitted an event and couldn't find it in the programme. I reported what I saw, and we found that the saved start time had already passed. Codex updated the form to flag past dates and added an admin view where I could find the saved event and correct its date.

Codex helped me get a working interface early. Testing it myself showed me why the database write and the user's next screen both matter. I also asked for a full booking check. The browser test booked the last two seats, restarted FastAPI, found the reservation again, and cancelled it. That gave me a repeatable way to check that the seat count stayed correct across a restart.

## Chat history

In the [selected prompts](prompts/selected-prompts.md), Codex wrote the second and seventh entries to verify the finished application. The other five are the contributor’s original messages.

The artwork brief is a project artifact. The complete original assessment chat export or share link still belongs in [prompts/](prompts/) before submission. Add any subsequent assessment sessions there as well.
