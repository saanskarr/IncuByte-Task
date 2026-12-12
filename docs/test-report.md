# Frontend test report

Verified locally on 13 December 2026 with Node.js 24.22.3 and headless Google Chrome.

| Check | Result |
| --- | --- |
| Unit tests | 5 passed. Covers the last available seat, invalid quantities, sold-out and started events, cancellation eligibility, and encoded search filters including zero prices. |
| Desktop and mobile preview | Passed. Three images loaded, the sold-out action was disabled, name search filtered the list, and the 390 px viewport had no horizontal overflow. |
| Account and booking flow | Passed with intercepted API responses. Registration led to sign-in, protected calls included a bearer token, and two tickets at ₹850 displayed ₹1,700. The cancellation action disappeared after cancellation. |
| Admin flow | Passed with intercepted API responses. Admin controls added seats, edited and deleted an event, and submitted a new event with numeric prices and seat counts. The regular-user view omitted admin actions. |
| Production build | Passed with Vite. |

Run instructions are in the [README](../README.md#frontend-checks). Backend tests and live end-to-end integration remain pending.
