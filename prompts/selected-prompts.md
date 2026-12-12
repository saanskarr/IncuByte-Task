# Selected House List prompts

## Contributor messages

These excerpts follow the order in which the contributor sent them.

> when i am signing in there is no event shown in the programne

> how do i sign in as admin so i can add my own events to the programme?

> event add nhi ho rha

> Submit hota hai, par event programme mein nahi dikhta

> ongoing event ki bhi dal do na jo ki 24 hrs me hone wale hai

> ok ek bar pdf padhke check kro sab cheeze ok hai na?

## Codex prompts used after implementation

Codex suggested the following two prompts in this chat. At the contributor’s request, Codex used them to verify the existing application on temporary databases.

### First sign-in

> On a fresh database, add three upcoming demo events with different dates and prices. Two should be bookable and one sold out. Verify that signing in shows those records, restarting preserves seat counts, and deleting an event keeps it deleted.

The signed-in catalogue returned three listings with distinct dates and prices. Two had seats available and one was sold out. Both regression tests passed: booking a seat and restarting preserved the reduced inventory, and deleting all three events and restarting kept the programme empty. [Backend tests](../backend/tests/test_booking.py)

### Full booking journey

> Use a temporary SQLite file and a real FastAPI server. In the browser, create a two-seat event as an admin, sign in as a customer, book both seats, and confirm it shows as sold out. Restart the server, verify the booking still exists, cancel it, and check that both seats return.

The Chrome test passed. The customer booked both seats for ₹251, saw the sold-out state, and found the reservation after FastAPI restarted. Cancelling restored both seats. [Live browser test](../frontend/checks/live-booking.mjs)
