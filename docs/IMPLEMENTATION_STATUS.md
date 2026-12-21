# Implementation and verification status

Updated 2026-12-22. The user approved the design and authorized implementation. Application source now replaces the planning placeholder; this is not yet a verified release build.

## Implemented in source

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
| Money/fuel/date/reminder/CSV and real SQLite migration/integrity suites | 17 tests passed on Node 26.7.0. Native node:sqlite runs SQL integrity tests; it is not the application driver. |
| Actual server workflow smoke | Passed using locally available Drizzle 0.45.2, Zod and native better-sqlite3 with only Next headers/cache and server-only boundaries mocked. Exercised vehicle, expense edit/replay, fuel, recurring maintenance completion, receipt, backup, clear, restore, archive and deletion restrictions. All test data used disposable temporary directories. |
| Syntax parsing | TypeScript compiler parsed application/test source successfully; repeat after changes with scripts/check-syntax.cjs. |
| Partial type diagnostics with available local packages | Caught and corrected actual schema/chart/backup type errors. Missing RHF/TanStack/Radix/Sonner/date-fns/Drizzle Kit packages still prevent complete inference and verification. This is not a passing full typecheck. |
| Full dependency install | Blocked by registry ECONNREFUSED and npm offline cache restrictions. No lockfile or installed project dependency tree exists. |
| Production build / full lint / full typecheck | Blocked by missing project dependencies. |
| Playwright production-browser tests | Authored but not run; needs dependencies, Chromium and a successful production build. Visual/layout/accessibility claims remain subject to browser review. |

The service harness can use project dependencies after installation (`npm run test:services`), or explicitly supplied existing local package directories. It does not modify those external installations. Its mocked Next boundaries mean it cannot prove routing, hydration, multipart transport or browser behavior.

## Current practical limits

- Main history uses server pagination; analytics currently load matching ledger rows for deterministic shared calculations. Profile larger datasets before adding materialized summaries or workers.
- Backups support at most 10,000 attachment files and 180 MiB combined source files, 256 MiB uncompressed bundle and 100 MiB uploaded compressed file. Files use built-in gzip/JSON rather than ZIP, avoiding an extra dependency. Settings explains complete backups versus metadata-only JSON exports.
- SQLite migration v1 is reviewed SQL applied transactionally using user_version. Do not blindly run a newly generated Drizzle baseline against an existing database. Before a future schema change, reconcile Drizzle snapshot metadata, review incremental SQL, make a complete pre-upgrade backup and test an upgrade fixture. No future upgrade path is claimed tested.
- EV state-of-charge consumption, odometer rollover/replacement, refunds, multi-currency conversion, automatic background notifications, OCR and native Windows packaging remain outside the initial scope.
- Permanent deletion of a service with linked reminder history is deliberately blocked until the reminders are removed. Archived vehicles must be restored before editing their expenses.
- Crash recovery code exists; comprehensive Windows power-loss/file-lock fault injection and large-dataset performance checks still need a production-capable test environment.

## Remaining release gate

Install and pin reviewed dependencies, generate a lockfile, run complete typecheck/lint/build, then production-browser workflows and viewport/accessibility review. Resolve discovered defects before treating the application as ready for daily financial records. Do not mark all roadmap phases complete based on source implementation alone.
