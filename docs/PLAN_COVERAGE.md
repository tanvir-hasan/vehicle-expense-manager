# Approved plan coverage audit

Updated 2026-12-22. This audit replaces the earlier implication that writing all nine module pages completed every release criterion.

Local-account follow-up: the user approved replacing the no-authentication constraint with multiple local accounts. The public landing page and local registration/sign-in/out/password-change flows are implemented. A verified session selects an isolated SQLite/files/backups workspace; legacy ownership requires a local code and explicit confirmation. Account isolation, concurrent requests, session revocation/expiry and ownership setup pass real HTTP checks. The suite now has 26 unit/database/reporting tests. See [AUTHENTICATION.md](AUTHENTICATION.md) for setup, installation recovery and remaining browser checks; older audit rows below describe the original milestone.

Productivity follow-up: CSV import, confirmed recurring fixed expenses and automatic local backups are implemented with schema-2 upgrade/recovery support. See [PRODUCTIVITY_FEATURES.md](PRODUCTIVITY_FEATURES.md). The suite now has 25 unit/database/reporting tests plus native and production HTTP workflow checks. The earlier direct Chrome check verified theme switching/reload persistence specifically; new productivity-screen visual checks remain outstanding because no Chrome window was available and Playwright stops at `spawn EPERM`.

| Area | Implemented scope | Evidence / remaining checks |
|---|---|---|
| Foundation | Strict TypeScript, App Router, local SQLite, Drizzle queries/schema, transactional initial migration, WAL/FKs, single-instance dataset ownership, pinned installed dependencies and lockfile | Build/typecheck/lint/native service tests pass. A fresh-machine `npm ci` and future-version migration fixture remain release checks. |
| Design system | Reference-based desktop shell, nine routes, sidebar/drawer, semantic colors, keyboard focus, empty/error/loading states, light/dark/system | Theme save endpoint and persistence pass real HTTP tests. Visual layout, keyboard/accessibility and actual browser theme behavior await a browser-capable environment. |
| Vehicles | Requested identity, purchase, registration, fuel/powertrain, image, notes and odometer fields; details/edit/archive/restore/restricted delete; ownership cost, fuel report, expense trend and maintenance timeline | Actual production Server Actions create and archive/restore a disposable vehicle. Native tests verify restrictions and persistence. Vehicle section navigation is available through in-page tabs. |
| Expenses/history | General and specialized expenses, categories, receipts, details/edit/delete, SQL search/filter/sort and server pagination | Native/service and real HTTP action/receipt tests pass. A 10,000-entry SQLite fixture verifies totals and indexed history queries. |
| Fuel/energy | Dedicated entry/history, L/kWh/kg/m3, fixed-point price/quantity, full/partial fill efficiency, weighted prices, per-vehicle fuel cost and compatible-unit summaries | Calculation tests and actual HTTP fuel actions pass. EV energy totals are available; consumption is deliberately unavailable without state-of-charge boundaries rather than fabricated from charging sessions. |
| Maintenance | Paid service extensions, provider/parts, date/mileage reminders, intervals, completion/recurrence, history and chronological timeline | Service and HTTP workflows pass. Reminders preserve service links; removing a reminder never deletes the expense. |
| Dashboard | Real-data totals, grouped trends, recent expenses, vehicle summaries, upcoming reminders, distribution and shortcuts; empty onboarding | Production route checks pass. Prior-period deltas are optional in the approved requirement and remain omitted rather than misleading. |
| Reports | Period/category/vehicle comparisons, explicit fuel/energy report, maintenance timeline/category breakdown, fuel vs operating cost/km, coverage labels, category/group filters, CSV and print/PDF | Real HTTP checks verify fuel-only CSV including quantity/price fields and report rendering. Printing now includes a separate full ledger rather than only the current interactive page. Browser PDF pagination remains a visual check. |
| Settings/data/About | Configurable name/currency/date/units/theme/payment/categories; complete backup/validated restore/JSON/confirmed clear; version/stack/About | Native backup round-trip, invalid checksum/schema/path/missing-file rejection and simulated interrupted-swap recovery pass. Production HTTP complete-backup download passes. Windows disk-full/file-lock and real power-loss fault injection remain unverified. |
| Quality | Unit, real SQLite, actual transactional service and production HTTP checks; authored Playwright workflow/theme/viewport regressions | 21 tests plus service/HTTP checks pass. Playwright launch is blocked by Windows `spawn EPERM`; no browser pass is claimed. |

## What changed during this audit

- Removed the theme reset effect and the toolbar's dependency on build-specific Server Action identifiers. Appearance applies immediately, persists in local browser storage, and is saved through a stable local endpoint. A failed workspace save cannot cause a flash/revert.
- Completed the production build with real type checking using supported Next worker-thread/API-checker options.
- Added fuel/energy and maintenance detail reports, vehicle section navigation/timeline, detailed CSV fields and full-ledger printing.
- Centralized fuel aggregation and operating-cost coverage; prevented ownership-total overflow.
- Pinned the existing installed versions without upgrades, improved recovery/report/performance tests, and replaced stale validation documentation.

## Intentional v1 boundaries

Native Windows packaging, external notifications, cloud services, authentication, predictions, OCR, odometer rollover, refunds, FX conversion and EV state-of-charge modeling are not silently treated as implemented. They were deferred or excluded by the approved scope. Browser screenshots, keyboard review and production browser regressions remain genuine release work; HTTP checks cannot substitute for them.

The earlier daily server returned HTTP 409 / `Server Action unavailable` for the previous theme action. A recovery backup was saved before requesting a manual restart because Windows denied stopping that process. After the user restarted it, `node scripts/check-live-theme.cjs` verified HTTP 200 and persisted dark/light/system preferences on port 3000. It restored the original preference and confirmed vehicle/expense counts were unchanged. The open browser page still needs refreshing to load the current client code; actual visual interaction remains unverified by automation.
