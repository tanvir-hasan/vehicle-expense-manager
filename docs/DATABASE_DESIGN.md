# Database design proposal

**Local accounts extension:** business schema remains version 2, separately instantiated in each account's workspace. The independent registry uses `drizzle/auth/0000_accounts.sql` for accounts, sessions and attempt counters. Business migrations and portable backups never contain identities/session secrets. See [AUTHENTICATION.md](AUTHENTICATION.md) for the verified account-to-workspace mapping and ownership flow.

The original proposal below records the approved design. Applied migrations are reviewed SQL under drizzle/migrations; runtime schema version is now 2. See IMPLEMENTATION_STATUS.md for verified scope.

## Schema 2 productivity extension

`0001_productivity.sql` adds recurring_templates (vehicle/category, expected amount, frequency, anchor, next unpaid date, paused state and optimistic revision), recurring_occurrences (composite template/date key and unique expense reference), import_batches (batch fingerprint and confirmed counts), and singleton backup_policy (schedule, retention and status).

Vehicle/category → recurring template is many-to-one; template → confirmed occurrences is one-to-many; each confirmed occurrence references one real expense. Foreign keys preserve audit links. Template categories must belong to Other, and templates lock currency alongside existing monetary records. Due-date and vehicle indexes support the recurring list. Import confirmations are atomic and retryable by fingerprint.

Schema-1 datasets receive a complete pre-upgrade archive before transactional migration. Supported schema-1 backups are validated and upgraded in staging before replacement. See [PRODUCTIVITY_FEATURES.md](PRODUCTIVITY_FEATURES.md) for backup limits, retention and recovery behavior.

## Conventions

UUID text primary keys, generated server-side; UTC integer milliseconds for created_at/updated_at on mutable entities. Business dates are validated calendar `YYYY-MM-DD` text, never shifted by UTC conversion. Include revision integer on mutable financial/vehicle rows. SQLite CHECKs enforce integer storage, bounded values and enum membership; Zod handles real date validity and cross-field checks. Parameterized SQL only.

Money is integer currency minor units, with one immutable ledger currency once records exist. Validate every stored value and aggregate against JavaScript safe-integer limits. Parse decimal strings without floating arithmetic. Unit price is fixed-point millionths of a major currency unit; quantity is thousandths of L, kWh, kg or m3. Use BigInt intermediate arithmetic, round half up once to currency minor units. Persist the computed amount in expenses as authoritative and reject mismatching client totals. Number conversion occurs only after range checks.

Distances are integer meters; km/miles are display/input conversions. Never sum quantities of different unit dimensions. Hybrid is a vehicle powertrain, not a purchased fuel category.

## Tables

All references default to RESTRICT unless explicitly stated. Optional means nullable; other fields are required unless a default is specified.

| Table | Columns and constraints |
|---|---|
| vehicles | id; name; type enum; manufacturer/model optional; manufacturing_year optional bounded integer; registration_number optional; registration_key optional unique normalized value (trim, uppercase, remove formatting separators); registration_date, purchase_date optional; purchase_price_minor optional >=0; powertrain enum; engine_capacity_cc optional >0; baseline_odometer_m >=0; baseline_date; current_odometer_m >= baseline; current_odometer_date; notes optional; archived_at optional; revision; timestamps. Image is a linked attachment. Blank registration normalizes to NULL so unregistered vehicles are allowed. |
| expense_categories | id; name; name_key; group enum fuel/maintenance/other; system_key optional unique; archived_at optional; timestamps; UNIQUE(group,name_key). Group cannot change once used. Seed all requested standard categories; custom categories may belong to any group. Archived categories remain visible in history but unavailable for new entries. |
| expenses | id; vehicle_id FK; category_id FK; kind enum general/fuel/maintenance; title; amount_minor >0; currency_code; occurred_on; odometer_m optional >=0; payment_method enum cash/card/bank/mobile/other; description optional; submission_key unique; revision; timestamps. Group and kind compatibility checked by service transaction, with triggers in initial SQL migration to reject incompatible inserts/updates. |
| fuel_logs | expense_id PK/FK expenses ON DELETE CASCADE; fuel_type enum petrol/diesel/octane/CNG/LPG/electricity/other; quantity_milli >0; quantity_unit enum L/kWh/kg/m3; unit_price_micromajor >0; station optional; is_full boolean; interval_valid boolean default true; notes optional. Compatible fuel/unit combinations checked by service and CHECK/trigger. Electric records do not use full-tank efficiency calculations. |
| maintenance_records | expense_id PK/FK expenses ON DELETE CASCADE; workshop optional; parts_replaced optional text; description/notes optional. Service title, category, cost, date and odometer live only in expenses. Parts are descriptive initially, not inventory. |
| maintenance_reminders | id; vehicle_id FK; category_id FK; title; due_date optional; due_odometer_m optional >=0; interval_days optional >0; interval_distance_m optional >0; source_service_id optional FK maintenance_records; completed_service_id optional FK maintenance_records; completed_at optional; notes optional; timestamps. At least one due target; completion timestamp and service link must both be set or both absent. Service must belong to same vehicle; validate and enforce with triggers. |
| app_settings | id=1 CHECK; application_name; currency_code and currency_exponent; date_format allowlist; distance_unit km/mi; volume_unit L/us_gal/imp_gal; theme light/dark/system; default_payment_method; due_soon_days=30; due_soon_distance_m=500000; timestamps. Explicit columns avoid unvalidated key/value settings. Currency code/exponent must match approved currency metadata. |
| attachments | id; expense_id optional FK; vehicle_id optional FK; role receipt/vehicle_image; storage_key unique; original_name; mime_type; byte_size >0; checksum; created_at. Exactly one owner; vehicle owner requires vehicle_image, expense owner requires receipt. At most one vehicle_image per vehicle using a partial unique index. Owner references RESTRICT, with explicit metadata deletion in the owning delete transaction. |

Fuel and maintenance extensions deliberately omit vehicle_id: their vehicle, amount, category, date and odometer are obtained through expenses. This removes contradictory duplicate facts. There must be exactly one corresponding extension for a specialized expense and none for general expenses at commit; services create/delete them in one transaction and integration tests assert this invariant. SQLite cannot express all deferred cross-table invariants with simple CHECKs; do not claim foreign keys alone guarantee them.

## Relationships

```mermaid
erDiagram
  vehicles ||--o{ expenses : owns
  expense_categories ||--o{ expenses : classifies
  expenses ||--o| fuel_logs : extends
  expenses ||--o| maintenance_records : extends
  vehicles ||--o{ maintenance_reminders : schedules
  expense_categories ||--o{ maintenance_reminders : categorizes
  maintenance_records o|--o{ maintenance_reminders : sources_or_completes
  expenses o|--o{ attachments : receipts
  vehicles o|--o| attachments : image
```

app_settings is a singleton without user ownership. Migration metadata is managed by Drizzle; schema version is also included in backup manifests.

## Indexes and deletion

- expenses(vehicle_id, occurred_on, id), expenses(category_id, occurred_on, id), expenses(occurred_on, id), expenses(amount_minor, id).
- maintenance_reminders(vehicle_id, completed_at), partial due_date/due_odometer indexes for incomplete reminders; indexes for source/completed service FKs.
- attachments(expense_id), unique partial attachments(vehicle_id) for images. Category name and registration uniqueness include archived rows.
- Fuel and maintenance PKs support expense joins; evaluate EXPLAIN QUERY PLAN before adding more indexes. Initial title search uses escaped LIKE; FTS is deferred until measurements justify it.

Archiving never deletes. Vehicle deletion is blocked by any expense/reminder; its image must be explicitly removed. Category deletion is blocked if referenced; system categories can be archived but not deleted. Deleting a service referenced by reminders requires explicit unlink/reopen or reminder deletion in the same transaction. Expense deletion removes its extension and receipt metadata explicitly; physical files are cleaned after commit. Confirmation states the impact. No cascading vehicle financial deletion.

## Calculation rules

Spending = sum(expenses.amount_minor) under the selected scope. Fuel/maintenance totals filter category groups and reconcile to total with other. Lifetime ownership = purchase price (if known) + all operating expenses, labeled partial if purchase price is missing. Purchase is never inserted again as an ordinary expense.

Fuel efficiency uses consecutive full fills for one vehicle, compatible fuel stream and unit. Distance = ending minus starting odometer. Fuel = quantities after the starting full fill through and including the ending full fill, including partial fills. Starting fill quantity is excluded. Positive distance, complete logs and no marked gap are required. Example: full at 1,000 km, partial 10 L, full at 1,400 km with 30 L yields 400/40=10 km/L. Combined efficiency is total valid distance / total valid fuel, not a mean of ratios. Backdated edits recompute intervals. Missing fills, ambiguous equal-date ordering, decreasing readings and mixed fuels invalidate the interval with an explanation. Do not claim an efficiency for hybrid combined energy without allocation data.

Weighted price = total compatible fuel spend / total compatible quantity; monthly spend needs no efficiency data. EV spend and kWh totals are supported; kWh/100 km needs an explicitly bounded complete charging/odometer interval with comparable starting/ending state of charge. Until those observations exist, show consumption unavailable. Do not apply liquid full-tank assumptions to charging sessions.

Fuel cost/km uses matched valid intervals and their fuel spend. Total operating cost/km uses all expenses in a clearly disclosed distance coverage window with known start/end odometer observations. Never divide lifetime spend by the vehicle's absolute odometer or include purchase cost in operating cost. Return unavailable for zero or unknown distance; show excluded records and coverage dates. Report comparisons disclose different coverage between vehicles.

Baseline is the odometer at tracking start, not assumed zero. Save current reading and its observation date as explicit vehicle state; later dated expenses may advance it but backdated entries do not silently lower it. Deletion does not rewind current state. Correction requires an explicit validated vehicle edit; reject chronological conflicts or request correction rather than silently rewriting history. Initial odometer replacement/rollover tracking is deferred and must show unsupported status.

Reminder status: completed wins; overdue if either known target is passed; due soon if a target is reached or within configured threshold; otherwise upcoming. Date is local calendar date; distance uses latest observed current odometer and displays its date. Missing/stale odometer does not imply a reliable mileage status. Recurrence is created once on completion, based on actual service date/odometer; no unsupported mileage forecasts.

Date presets use inclusive calendar start and exclusive next-day end. Chart grouping (month/quarter/year) is separate from date range. Fill missing periods with zero, not fabricated transactions. Prior-period comparison uses an equal comparable elapsed window; zero baseline shows unavailable/new spending rather than infinite percentage. Increased spending uses neutral text, not an automatic success color.
