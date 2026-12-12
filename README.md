# House List

House List is a React ticket-booking frontend for a FastAPI service. Visitors can explore three illustrative listings before signing in. Signed-in users can search the live programme, book tickets and cancel eligible reservations. Admin users can create, edit and delete events and add seats.

**Project status:** The frontend is implemented. The FastAPI service, persistent database, server-side authorization and backend TDD are outstanding. The browser tests use API fixtures. This repository is a frontend milestone.

![House List sample programme on desktop](docs/programme.png)

[Mobile preview](docs/mobile.png) · [Frontend test report](docs/test-report.md)

## Run locally

Use Node.js 22.12+ and npm. From the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open the URL Vite prints. The sample programme and its filters work immediately. Sign-in, registration, live listings, bookings and admin actions require a running backend. The frontend uses React, Vite, HTML, CSS and Tailwind's stylesheet, reset and utility classes.

Vite proxies requests beginning with `/api` to `http://127.0.0.1:8000`. To use a different development server, set `API_ORIGIN` in `frontend/.env.local` and restart Vite. Run `npm run build` to generate `frontend/dist`. A production host needs to serve that directory and route `/api` to FastAPI.

## Frontend's expected API contract

The assessment specifies routes. The request and response field names below are integration choices made for this client. The server implementation must validate inputs, permissions, capacity and cancellation rules independently.

| Method and route | Request or response used by the frontend |
| --- | --- |
| POST /api/auth/register | JSON with email and password. A successful response opens the sign-in form. |
| POST /api/auth/login | JSON with email and password. Returns a JSON object with access_token and user.role. The admin role is named admin. |
| GET /api/events | Returns an array of upcoming event objects. |
| GET /api/events/search | Same response. Optional parameters are name, venue, category, date_from, date_to, min_price and max_price. Dates use YYYY-MM-DD. |
| POST /api/events | Sends event_code, name, venue, category, starts_at, ticket_price and seats_available. |
| PUT /api/events/{id} | Sends the editable event fields. Seat changes use the dedicated add-seats action. |
| DELETE /api/events/{id} | Accepts a successful JSON response or HTTP 204. |
| POST /api/events/{id}/book | Sends a positive integer in tickets. |
| POST /api/events/{id}/add-seats | Sends a positive integer in seats. |
| GET /api/bookings/me | Returns an array of booking objects with an embedded event. |
| POST /api/bookings/{id}/cancel | Sends an empty request body. |

An event includes id, event_code, name, venue, category, starts_at, ticket_price and seats_available. The optional image_url overrides the category artwork. A booking includes id, event, tickets, total_price and status. The client understands confirmed and cancelled. It displays timestamps in the viewer's local time and prices in Indian rupees. Return timestamps with an explicit timezone offset and prices in major currency units. Return the original total price stored on each booking.

Protected requests carry an Authorization bearer token. The client keeps its session in the current tab's session storage and clears it on sign-out or a protected endpoint's 401. Business errors can use a FastAPI detail string or validation-error array. Successful operations accept JSON or HTTP 204.

## Frontend checks

```sh
cd frontend
npm test
npm run build
```

For the browser checks, install Google Chrome. Start Vite with `npm run dev -- --host 127.0.0.1 --port 4197 --strictPort` in one terminal, then run `npm run test:ui` in another from the frontend directory. Set `FRONTEND_URL` to use a different local URL. Set `CAPTURE_SCREENSHOTS=1` to refresh the desktop and mobile previews.

## My AI Usage

The contributor selected FastAPI, limited AI co-authorship to the frontend, and chose image-led event cards when asked to select a dashboard direction.

Codex wrote the React frontend, its API adapter, visual styling, fixtures, tests and frontend documentation. Codex used ImageGen to generate the three event photographs from a custom art brief. The exact image-generation prompt is preserved in [the artwork brief](docs/artwork-prompt.md). The frontend commits credit Codex.

The design choice gave the prototype a concrete direction. Using fixtures let Codex exercise registration, booking and admin screens before the backend existed. Those checks verify what the browser displays and sends. They leave database persistence, concurrent bookings, token verification and authorization for live integration testing.

## Chat history

The artwork brief is a project artifact. The complete original assessment chat export or share link still belongs in [prompts/](prompts/) before submission. Add any subsequent assessment sessions there as well.
