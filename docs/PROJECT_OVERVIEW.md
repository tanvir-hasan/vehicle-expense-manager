# Project overview

Status: design approved by the user; application source implemented. See [implementation status](IMPLEMENTATION_STATUS.md) for verification results and remaining release gates. This document retains the approved design rationale.

## Product and boundaries

Vehicle Expense Manager provides separate local account workspaces for multiple personal vehicles, accurate expense history, fuel and energy usage, maintenance reminders, and reports. The user approved authentication on 2026-12-22, superseding the earlier no-authentication boundary. Records, credentials, images, receipts, settings and backups remain on the local filesystem. There are no cloud services, telemetry, remote fonts or online exchange rates. Internet access is needed for dependency installation, not routine use. See [AUTHENTICATION.md](AUTHENTICATION.md) for existing workspace ownership and account isolation.

The screenshot defines visual direction, not application data. Its name, numbers, dates, vehicle, and native title bar will not be copied as facts. The app uses a neutral Dashboard heading because no profile module is required.

## Module contracts

| Module / route | Responsibilities and completion behavior |
|---|---|
| Dashboard `/dashboard` | Four spending totals, expense overview, recent expenses, compact vehicle summary, and upcoming maintenance. All use one date/vehicle scope. Distribution and additional quick actions sit below the primary viewport. Empty database shows Add Your First Vehicle. |
| Vehicles `/vehicles`, `/vehicles/new`, `/vehicles/[id]`, `/vehicles/[id]/edit` | All requested identification, purchase, registration, powertrain, image and notes fields; create/edit/archive/restore. Detail tabs show overview, expenses, fuel, and maintenance. Archive preserves every historical record. |
| Add Expense `/expenses/new`, details/edit `/expenses/[id]` | Validated common expense form, payment method, receipt, vehicle/category/date/odometer. Fuel and maintenance choices reveal their required specialized fields and save through the same services as dedicated forms. |
| Fuel `/fuel` | History, entry/edit, full/partial fills, station, quantity/unit/price, spend, weighted price, valid consumption intervals and missing-data explanations. Support liquid fuel, gas units, and electric energy separately. |
| Maintenance `/maintenance` | Paid service records, parts notes, workshop, next-service targets, recurrence settings and timeline; reminders can also exist without a paid service. Completing a reminder links a service and creates the next occurrence when configured. |
| History `/history` | Canonical ledger with date, vehicle, title, category, amount, odometer, actions; URL-backed search, filters, sorting and pagination. Archived vehicles remain searchable. |
| Reports `/reports` | Expense, fuel, maintenance and vehicle comparisons; presets and custom range; CSV and print CSS. Browser Print to PDF initially satisfies practical PDF output. No unsupported forecasts. |
| Settings `/settings` | Name, currency, dates, distance/volume display, theme, payment default, categories, database information, backup/restore/export and confirmed clearing. |
| About `/about` | Name, package version, description, stack, configured developer attribution and copyright. Do not invent developer identity. |

Supported vehicle types: car, sedan, SUV, motorcycle, scooter, other. Fuel/powertrain options include petrol, diesel, octane, CNG, LPG, electric, hybrid, other. Expense seed categories include every category in the request, with immutable fuel/maintenance/other group membership and user-created categories. Category seeds contain no financial records. Optional demo data runs only against a separate development database.

## Decisions proposed for approval

- One ledger currency per dataset, initially suggested BDT from the reference; confirm during first-run vehicle setup. Before financial entries it may change freely. Afterwards currency cannot simply relabel history; start a new dataset or use a separately designed explicit migration. Display units can change without rewriting canonical data.
- Fuel and maintenance are one-to-one extensions of ledger expenses. Summaries sum the ledger once, preventing double counting.
- Purchase price is an asset field, excluded from operating-expense totals and added once for lifetime ownership cost. No depreciation, resale, loans, refunds, or currency conversion in v1.
- Keep historical vehicle/category links. Permanent vehicle deletion is available only when no linked history or reminders remain. Users must explicitly delete history first; default action is archive.
- Receipts: PDF/JPEG/PNG, initial 10 MiB per file; vehicle image JPEG/PNG up to 5 MiB. Tune with real usage. No OCR, SVG or remote image imports initially.
- Reminder defaults: due soon within 30 calendar days or 500 km; configurable. Status is derived, never an unsupported prediction.

## Risks and mitigation

| Risk | Mitigation / release evidence |
|---|---|
| Native driver ABI on Windows | Install and query better-sqlite3 on supported Node LTS; document toolchain/prebuilt support before proceeding. node:sqlite is a fallback only after equivalent Drizzle, backup and migration checks. |
| Financial duplication or rounding | Single ledger, fixed-point parsing and shared transactional services; reconciliation tests. |
| Misleading fuel efficiency | Require complete compatible full-fill intervals; label exclusions and return unavailable instead of zero. |
| Restore data loss | Validated staged restore, automatic pre-restore backup, closed handles, maintenance mode and recoverable swap. |
| Local file corruption/disk full | WAL, foreign keys, short transactions, safe migration backups and actionable filesystem errors. Test interruption recovery. |
| Unauthenticated local endpoint exposure | Loopback binding, strict Host/Origin validation for mutations and uploads, no permissive CORS. Do not expose through LAN/public tunnels. |
| Growing synchronous database work | Indexed and paginated queries, SQL aggregation; measure before adding workers. |
| Overloaded interface | Progressive disclosure, common forms and detail tabs; check reference resolutions and keyboard use. |
| Odometer correction or missing history | Explicit dated baseline, chronological validation and correction workflow; report only known coverage. |
| Package availability/version drift | Registry installation currently blocked; pin reviewed versions and lockfile, then perform Phase 1 checks before claiming a working application. |

## Scope completion

Every requested module is available using actual records; aggregates reconcile; backups restore attachments and settings; empty states and destructive confirmations work; application works offline after install. Quality gates and phase-specific evidence are defined in the roadmap and testing strategy. Native packaging, bank integrations, predictive maintenance and background notifications are deferred.
