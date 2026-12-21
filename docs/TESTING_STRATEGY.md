# Testing strategy

No application tests have run: dependencies could not be installed and business logic is not implemented. Do not write tests that merely restate placeholder markup. Add tests with each risky workflow.

## Layers and fixtures

| Layer | Tool and meaningful coverage |
|---|---|
| Unit | Vitest; decimal money parsing/rounding/bounds, quantity conversions, aggregate reconciliation, full-fill intervals, weighted price, coverage-based cost/km, local calendar periods and reminder precedence. |
| Database | Vitest with real better-sqlite3 files in isolated temporary directories; migrations, foreign keys, CHECKs, unique indexes, archive preservation, restricted deletion, transactions and cleanup. Never mock SQLite to claim integrity. |
| Integration | Domain services against real migrated SQLite: vehicle→expense, fuel+ledger, service+reminder, replay, optimistic concurrency, filtered reporting, backup/restore and attachments. Inject clock/storage paths for determinism. |
| Component | Testing Library/user-event for conditional form fields, accessible errors, pending controls, filtering and dialog focus. Test client islands rather than attempting to render async Server Components in jsdom. |
| Browser | Playwright against production Next server and a disposable APP_DATA_DIR: navigation, onboarding, forms, history, chart data, exports, themes and restart persistence. Accessibility checks plus manual keyboard/contrast review. |

Use fixed dates/timezone fixtures, including Asia/Dhaka and a DST locale for calendar regression tests. Every worker owns its database directory and port. Fixtures cover no vehicles, one empty vehicle, archived vehicles, all requested categories, hybrid/EV, multiple currencies in separate datasets and at least 10,000 expenses for profiling. Optional development seeds never target the real dataset by default.

## Critical examples

- `0.1 + 0.2` entered as currency decimals results in exactly 30 minor units for a two-decimal currency; zero/negative values, excess precision and overflow are rejected.
- Full 1,000 km → partial 10 L → full 1,400 km/30 L yields 10 km/L; first fill is excluded. Missing or inconsistent readings yield unavailable. Aggregated efficiency weights by distance/fuel.
- EV kWh sessions without bounded complete consumption observations produce spend/energy summaries and an explanatory unavailable consumption state.
- Dashboard total equals category totals and report/CSV totals for identical scope. Purchase price enters lifetime ownership exactly once and never operating totals.
- Date filters cover month-end/year-end/leap-day and custom inclusive end dates. Empty prior period yields no divide-by-zero comparison.
- Failed specialized insert rolls back the expense; repeated submission creates one record; stale edit is rejected. Attachment failure leaves no falsely successful receipt.
- Reminder due-date/mileage thresholds, dual-target precedence and completion recurrence work under a frozen clock. Completing twice cannot create duplicate future reminders.
- Archive leaves totals/history unchanged; used categories cannot change group; deletion does not orphan receipts, extension rows or completed reminder links.
- Backup while WAL is active restores all records/settings/images/receipts. Reject traversal, malformed SQLite, missing attachments, unsupported schema and oversized archives. Simulated interruption during Windows swap recovers the original dataset.
- Cross-origin mutations and invalid Host requests fail; private file handlers cannot read arbitrary paths. Formula-like CSV text is neutralized without changing stored notes.

## Release checks

After package installation establish scripts for Vitest and Playwright. Required gate: clean install, lint, typecheck, production build, calculation/database/integration suites and core production-browser smoke. Verify production startup and offline use, not just dev-server rendering. Repeat relevant tests after changes; broaden only when risk warrants it.

Review 1366×768, 1440×900, 1920×1080 and narrow 390 px layouts, keyboard-only flows, light/dark/system, empty/error/loading and long labels. Record reference hardware and query/render timings. Tests must never touch the user's data directory or require an external service. A release records passed checks, blocked checks and known limitations separately; no arbitrary coverage percentage substitutes for the critical cases above.
