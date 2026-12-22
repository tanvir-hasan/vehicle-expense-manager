# Implementation and verification status

Updated 2026-12-22 after the local-account and landing-page milestone. Production build, lint, typecheck, 26 unit/database/reporting tests, native service workflows and authenticated production HTTP workflows pass. The authentication checks cover legacy ownership, two-account record/file/export isolation, concurrent requests, session expiration and password revocation. See AUTHENTICATION.md for setup and recovery. Playwright remains subject to the process-launch restriction; no new visual pass is claimed.

## Implemented in source

- Public landing page with sticky navigation, hero, illustrative preview, services, how-it-works steps, local-data section, closing CTA and footer; responsive CSS scoped to the public page.
- Local registration/sign-in/out, password changes, server-side session checks and per-account SQLite/files/backups. Existing workspace ownership requires a local setup code and explicit confirmation; later accounts start empty. The user explicitly approved replacing the initial no-auth requirement.

- CSV import with mapping, read-only preview, validation, duplicate detection, idempotent confirmation and a complete pre-import recovery archive.
- Weekly/monthly/yearly fixed-cost templates with explicit payment confirmation, month-end anchors, pause/resume and linked payment history.
- Automatic daily/weekly local backups with configurable retention, validation before pruning, success/error status and downloads. Scheduler runs while the local server is open after the first workspace request.
- Transactional schema-1 to schema-2 upgrade with a complete pre-upgrade archive; supported old backups upgrade in staging before confirmed restore.

- Responsive desktop shell with all nine navigation destinations, collapsible sidebar, small-screen drawer, local system fonts, light/dark/system themes and first-vehicle empty state.
- Vehicle forms and detail pages, registration normalization, image upload, purchase fields, dated odometers, archive/restore and restricted permanent deletion.
- Common expense ledger, general/fuel/service forms, details/edit/delete, receipt downloads/removal, custom categories, SQL search/filtering and server-paginated/sorted main history.
- Fixed-point financial calculations, compatible fuel units, partial/full fill efficiency, weighted fuel prices, electric cost/kWh summaries and honest insufficient-data messages.
- Maintenance service records, date/mileage reminders, recurring completion and service history. Completing a reminder records a paid service; it does not invent a financial transaction without user entry.
- Dashboard totals/charts/vehicles/recent expenses/reminders, real-record reports, vehicle/category/period comparisons, coverage-limited operating cost, CSV, browser printing/PDF and JSON record exports.
- General settings, currency lock after monetary records, private attachments, SQLite WAL/foreign keys, initial transactional migration, process ownership lock and restore recovery journal.
- Complete versioned gzip backup (.vembak), file checksums, candidate integrity validation, explicit replacement confirmation, automatic pre-restore/pre-clear recovery copies and retained old datasets.

## Verification evidence

| Check | Result |
|---|---|
| Money/fuel/date/reminder/CSV/recurrence/reporting and real SQLite integrity suites | 26 tests passed on Node 26.7.0. Includes a 10,000-entry fixture and indexed history reads; this measures database queries, not browser rendering. Native node:sqlite runs SQL integrity tests; it is not the application driver. |
| Actual server workflow smoke | Passed using installed Drizzle 0.45.4 and better-sqlite3 13.2.0 with only Next headers/cache and server-only boundaries mocked. Includes vehicle/expense/fuel/service/receipt workflows, backup/clear/restore, invalid archive cases and simulated interrupted dataset replacement recovery. All test records used disposable storage. |
| Syntax parsing | TypeScript compiler parsed application/test source successfully; repeat after changes with scripts/check-syntax.cjs. |
| Installed dependency tree | `npm ls --depth=0` passes. Existing lockfile versions are pinned in the manifest without upgrades. A clean-machine installation remains unverified. |
| Production build / full lint / full typecheck | All pass. Type checking remains enabled; Next uses its API checker with worker threads to avoid this environment's blocked CLI subprocess. Runtime-data tracing warnings were resolved without changing filesystem validation. |
| Production HTTP workflows | Passed against a separately started production server and disposable database: all nine routes, theme persistence, origin rejection, actual vehicle/fuel/service Server Actions, receipt download, filtered detailed CSV, report rendering, backup and archive/restore. |
| Playwright production-browser tests | Authored, but browser launch is blocked by Windows `spawn EPERM`. A cached Chromium was located but could not be launched. No browser visual, keyboard, responsive or hydration pass is claimed. |

The service harness (`npm run test:services`) mocks Next request/cache boundaries; the production HTTP harness (`node scripts/check-http.cjs`, disposable server on port 3107) verifies actual requests and multipart Server Actions as well. Neither substitutes for browser behavior or visual review.

## Current practical limits

- Main history uses server pagination; analytics currently load matching ledger rows for deterministic shared calculations. Profile larger datasets before adding materialized summaries or workers.
- Backups support at most 10,000 attachment files and 180 MiB combined source files, 256 MiB uncompressed bundle and 100 MiB uploaded compressed file. Files use built-in gzip/JSON rather than ZIP, avoiding an extra dependency. Settings explains complete backups versus metadata-only JSON exports.
- Reviewed SQL migrations use user_version, now schema 2. The populated v1-to-v2 upgrade and schema-1 backup restoration are tested with actual better-sqlite3 and referenced receipts. Do not blindly run a regenerated Drizzle baseline; later versions still require reviewed incremental migrations, pre-upgrade backups and upgrade fixtures.
- EV state-of-charge consumption, odometer rollover/replacement, refunds, multi-currency conversion, automatic background notifications, OCR and native Windows packaging remain outside the initial scope.
- Permanent deletion of a service with linked reminder history is deliberately blocked until the reminders are removed. Archived vehicles must be restored before editing their expenses.
- Crash recovery code exists; comprehensive Windows power-loss/file-lock fault injection and large-dataset performance checks still need a production-capable test environment.

## Remaining release gate

Theme follow-up: Chrome inspection exposed the precise hydration mismatch: the server rendered `disabled=""` while the client expected `disabled={false}`. React left the disabled DOM attribute intact. The button now depends only on the identical initial pending state, resolves theme inside the click handler, and bounds saves to ten seconds. Direct Chrome UI verification confirmed the button is enabled, light → dark works, dark persists after reload, and dark → light works, with the previous hydration issue gone. This verifies the theme interaction specifically; it does not represent a passing full Playwright or accessibility suite.

Run full production-browser workflows and viewport/accessibility review in an environment that permits launching a browser. Independently exercise a fresh install, Windows disk-full/locked-file faults and long-session behavior. The new productivity screens have service/HTTP coverage, but no visual pass: Playwright stops at `spawn EPERM` and no Chrome window was available during this milestone. Do not mark remaining visual and fault-injection gates complete based on source, native and HTTP checks.
