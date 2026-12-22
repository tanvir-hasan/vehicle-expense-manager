# Development roadmap

## Added milestone: public landing and local accounts (implemented)

- User-approved scope: multiple local accounts with separate vehicle data, superseding the original no-authentication requirement.
- Deliverables: sticky-header landing page with hero/services/how-it-works/closing CTA/footer; local registration/sign-in/out/password changes; independent account registry and per-account SQLite/files/backups; first-owner legacy confirmation.
- Acceptance: no unauthenticated record access; accounts cannot query each other's records or attachments; downloads/imports/restores/clear are scoped to one workspace; concurrent requests retain their own roots; password changes invalidate every account session; existing records survive first-owner setup.
- Validation: 26 unit/database/report tests, native workflow tests and authenticated production HTTP tests; dedicated HTTP checks cover ownership, isolation, expiration and rate limits. Landing and auth UI regressions are authored in Playwright; visual/keyboard/viewport execution remains a release gate where browser launch is blocked. See [AUTHENTICATION.md](AUTHENTICATION.md).

## Added milestone: local productivity (implemented)

- Objectives: safely bring in existing records, prepare fixed costs and maintain automatic recovery copies.
- Dependencies: existing vehicle/expense transactions, fixed-point calculations, complete backup/restore and local request validation.
- Deliverables: CSV mapper/preview/atomic import; confirmed weekly/monthly/yearly fixed-cost templates; configurable automatic local backup schedule/retention/status/downloads; schema-2 migration and recovery documentation.
- Acceptance: preview never writes; invalid imports cancel all rows; duplicate/retried batches never double-charge; templates create expenses only after confirmation; month-end anchors recover; retention removes only automatic archives after a verified success; older backups remain restorable.
- Tests: 25 unit/database/report tests plus actual native and production HTTP workflows pass. Populated v1 upgrade, preserved receipts, failed backup protection, CSV rejection/replay, recurring confirmation, backup failures/retention and old/new restore are covered. Browser/Windows fault-injection release gates remain open. See [PRODUCTIVITY_FEATURES.md](PRODUCTIVITY_FEATURES.md).

Status: all core module source is present and the production build, lint, typecheck, calculation/database/reporting suites, service checks and production HTTP checks pass. Dependencies are installed and pinned. Browser visual/accessibility checks remain blocked by Windows browser-process permissions. See IMPLEMENTATION_STATUS.md and PLAN_COVERAGE.md; these distinguish implemented features from verified release gates.

Each phase ends with a reviewable deliverable and recorded checks. Implement vertical workflows before expanding analytics. Dependencies below describe implementation order, not a requirement to install every future library immediately.

## Phase 1 — Foundation

- Objective: a reproducible local runtime with persistent storage.
- Tasks: resolve and pin stable dependencies; create lockfile; validate Node/Windows native SQLite; finalize approved schema; generate/review initial migrations; implement server-only lazy connection, storage paths, startup/migration runner and error handling. Seed standard categories/settings only. Configure strict TypeScript, ESLint and test harness.
- Dependencies: plan approval and registry access. Blank scaffold is already present.
- Deliverables: working blank App Router application, reviewed migrations, storage README and test database factory.
- Acceptance: clean `npm ci`, typecheck, lint and production build pass; production server binds loopback; restart retains data; build creates no personal database; empty database contains no transactions.
- Tests: real temporary SQLite open/query/close, PRAGMA foreign_keys check, migration on empty database, repeated migration, permission/disk error handling and native driver smoke test.

## Phase 2 — Design system

- Objective: consistent accessible desktop shell.
- Tasks: tokens, system font, sidebar with nine destinations and version, page headers, buttons, inputs, cards, tables, dialogs, skeletons, error/empty states; light/dark/system theme and print foundation.
- Dependencies: Phase 1.
- Deliverables: reusable shell and primitives with placeholder routes.
- Acceptance: no decorative car backgrounds; clear keyboard focus; responsive at 1366×768, 1440×900 and 1920×1080; usable narrow-screen navigation; no page-level horizontal overflow.
- Tests: navigation, sidebar collapse/drawer, keyboard dialog focus restoration, contrast and theme persistence; visual review at target sizes.

## Phase 3 — Vehicles

- Objective: manage vehicle lifecycle and establish tracking baseline.
- Tasks: all requested fields, image lifecycle, first-vehicle onboarding, list/detail/edit, archive/restore, safe deletion and current-odometer corrections.
- Dependencies: Phases 1–2.
- Deliverables: real vehicle workflow and detail tabs prepared for later modules.
- Acceptance: validation errors preserve input; normalized duplicate registration rejected; archives retain history; empty onboarding disappears after creation; invalid image rejected; restart preserves records.
- Tests: CRUD, registration uniqueness, archived filtering, image cleanup failure recovery, deletion restrictions and odometer baseline.

## Phase 4 — Expenses

- Objective: accurate canonical ledger and searchable history.
- Tasks: category seeds/custom categories, shared expense form, receipt handling, details/edit/delete; history search, date/vehicle/category filters, stable sorting and pagination; payment defaults.
- Dependencies: Phase 3.
- Deliverables: general-expense workflows and common transaction service. Specialized choices link to later modules until implemented.
- Acceptance: integer amounts, valid dates and FK ownership; duplicate submissions create one row; archived vehicle cannot receive new expenses; used category cannot be reclassified/deleted; URL filters survive refresh; receipt deletion is explicit.
- Tests: amount parsing/rounding, validation, transaction rollback, two-tab edit conflict, replay, pagination boundaries and filtered sums.

## Phase 5 — Fuel

- Objective: reliable fuel/energy tracking with honest coverage.
- Tasks: specialized form and history, fixed-point quantity/price calculations, full-fill intervals including partials, compatible-unit analytics and EV missing-data states. Route generic Fuel expense entry through the same service.
- Dependencies: Phase 4.
- Deliverables: atomic expense+fuel writes, fuel reports on detail pages.
- Acceptance: one fuel purchase creates one ledger expense; edits/deletes reconcile; liquid example in database design yields 10 km/L; quantity and unit price match saved total; EV kWh is never labeled liters.
- Tests: partial/full sequences, missing fills, equal-date ambiguity, mixed units, backdating, zero distance, rollback and safe numeric bounds.

## Phase 6 — Maintenance

- Objective: service history and actionable reminders.
- Tasks: record services/parts/workshop, next targets, standalone schedules, configurable recurrence, completion and chronological timeline. Reuse generic expense entry.
- Dependencies: Phase 4; Phase 5 may be completed independently first.
- Deliverables: service ledger extension and reminder engine.
- Acceptance: date and distance rules produce correct statuses; completion creates at most one next occurrence; same-vehicle completion enforced; edits/deletes keep reminders consistent; no external notification service.
- Tests: frozen-clock date boundaries, mileage thresholds, stale odometer, dual-target precedence, repeated completion, reference deletion and transaction rollback.

## Phase 7 — Dashboard

- Objective: prioritized overview from real data.
- Tasks: four totals, scoped chart, recent records, vehicles, upcoming maintenance, optional distribution and quick actions; zero/comparison/loading/error states.
- Dependencies: Phases 3–6.
- Deliverables: responsive dashboard using shared aggregation services.
- Acceptance: total equals fuel+maintenance+other; all widgets honor scope; chart buckets match selected grouping; no fabricated data; empty database provides Add Your First Vehicle; no green success cue for higher spending.
- Tests: reconciliation against fixtures, date boundaries, missing periods, zero prior period, archived history, empty states and desktop visual checks.

## Phase 8 — Reports and analytics

- Objective: explainable reports and exports.
- Tasks: expense/fuel/maintenance reports, comparisons, presets/custom ranges, ownership and operating costs, CSV export and printable report layout. Browser print provides PDF initially.
- Dependencies: Phase 7.
- Deliverables: reusable reporting queries, export handler and print stylesheet.
- Acceptance: dashboard/table/CSV/print totals reconcile under identical scope; currency/unit/coverage labels visible; filters apply to exports; CSV neutralizes spreadsheet formula cells; no unsupported predictions.
- Tests: all date presets including leap years, comparison coverage, CSV quoting/Unicode/formula handling, print layout and full database reconciliation.

## Phase 9 — Settings and data management

- Objective: preferences and recoverable local data operations.
- Tasks: name/date/unit/theme/payment settings, categories, database info, currency lock, versioned JSON export, complete backup/restore and clear-data confirmation; About metadata.
- Dependencies: all data-producing modules and storage protocol.
- Deliverables: settings, backup manifest/archive, maintenance gate, restore recovery journal and documented recovery procedure.
- Acceptance: display-unit changes preserve values; changing currency cannot relabel history; restore rejects corrupt/newer/unsafe archives before replacing anything; verified backup contains receipts/images; interrupted replacement recovers; clear-data requires explicit confirmation and backup.
- Tests: full round-trip dataset equality, attachment equality, WAL snapshot, invalid paths/archive limits, missing files, schema mismatch, disk full, locked Windows files, interrupted swap and concurrent writes blocked during maintenance.

## Phase 10 — Quality assurance

- Objective: dependable daily use and release documentation.
- Tasks: close defects, accessibility review, offline verification, performance checks, restart/upgrade exercises and user guide. Refine UI using actual data density.
- Dependencies: Phases 1–9.
- Deliverables: release checklist, test evidence, known limitations and local startup/backup/recovery instructions.
- Acceptance: typecheck/lint/build and risk-focused suites pass; no external requests during routine use; all requested workflows pass; no data loss on tested interruption paths; 10,000-expense fixture remains usable. Initial target: filtered reads under 200 ms and ready dashboard under 1 second on documented reference hardware; measure and adjust transparently.
- Tests: production-mode end-to-end smoke, representative long session, restart persistence, migration from previous fixture, all target viewports and 390 px usability check.

## Approval gate

Review architecture, currency policy, schema, calculation coverage and backup behavior first. Approval authorizes Phase 1 completion and phased implementation; it does not turn untested foundation files into verified deliverables. Record subsequent phase results in this document or a short implementation log.
