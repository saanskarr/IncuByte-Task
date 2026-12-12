# Custom prompts for House List

Codex wrote these prompts after the full-stack implementation. They build on the contributor’s choices of FastAPI for the backend and image-led event cards for the frontend.

## Check the last two seats

> An event has two seats left. Two customers each request both seats at the same time. Run the existing concurrency test and report how many reservations succeed, what the other request receives, and how many seats remain after two simultaneous attempts to cancel the successful reservation. Check whether the test uses distinct customer accounts before describing its coverage.

Codex ran this check. The test uses the same customer account for both concurrent requests. One booking succeeded (201) and one received a conflict (409). One cancellation succeeded (200) and the other received a conflict (409), leaving exactly two seats available. A race between two distinct accounts remains untested by this case.

## Review an event card on mobile

> Keep the image-led event cards. Open the programme at a width of 390 pixels and find a sold-out event. Can a customer tell it is sold out before opening the card? Check the date, venue, price and booking control. Report one specific usability issue if you observe one, with the event name and the steps to reproduce it.

## Trace a price change

> An organiser sells two tickets at ₹125.50 each, then changes the event price to ₹150. Trace the original reservation from the FastAPI booking endpoint through SQLite to My bookings. Which stored value supplies the displayed total? Identify the test that would fail if the screen displayed ₹300 for the original reservation.
