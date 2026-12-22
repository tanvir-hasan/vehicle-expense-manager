# Import, recurring expenses and automatic backups

Implemented 2026-12-22. These features stay local and add no dependencies or accounts.

## CSV import

Open **Expense History → Import CSV** or the import link in Settings. Import vehicles first, then expenses. Download blank CSV headers, choose a UTF-8 file, select its delimiter and odometer unit, map columns, validate, review and confirm.

- Supports comma, semicolon and tab delimiters; quoted delimiters/newlines and escaped quotes; maximum 1 MiB, 1,000 data rows and 50 columns.
- Dates use `YYYY-MM-DD`; amounts use the workspace currency and its decimal precision. No currency conversion occurs. Application report CSV exports use meters, irrespective of display units.
- Vehicle imports require name, odometer and tracking baseline date. The imported odometer is the baseline and current reading on that date. Existing registrations and matching vehicles are skipped, never overwritten.
- Expenses require a title, category, date and an unambiguous vehicle name/registration/ID, or a selected vehicle override. Add custom categories before importing. Archived vehicles/categories cannot receive imports.
- Fuel rows require quantity and unit price. An optional total must equal the rounded calculated cost. Missing full-tank/history flags default to false. Electricity uses kWh; gas and liquid units are validated.
- Matching transactions and repeated rows are skipped. Fill-history flags do not make a second financial transaction. An intentional identical payment can be entered manually. No fuzzy matching or automatic merging occurs.
- Preview performs no writes. Invalid rows block the entire import. Confirmation revalidates the preview, saves a complete pre-import recovery backup, and commits ready rows in one transaction. Retrying the same confirmed batch does not duplicate it.
- Attachments and maintenance schedules are not imported from CSV. Add receipts/images or reminders separately. CSV/JSON exports do not replace complete backups.

## Recurring fixed costs

Open **Expense History → Recurring expenses**. Create a template for an active vehicle and an Other category, such as insurance, parking, registration or tax.

Templates support weekly, monthly and yearly schedules. **Review payment** opens a prefilled expense form. Confirm the actual payment date, amount and method before selecting **Record payment**. Only this confirmation creates a ledger entry and advances the schedule. A due template alone never creates a payment.

Monthly schedules retain their original day: January 31 → February 28 → March 31. Yearly February 29 schedules return to February 29 in leap years. Missed occurrences remain due and are confirmed individually. Editing the next unpaid date or frequency deliberately resets the anchor. Pause/resume preserves the next unpaid date.

Confirmed occurrences link to their financial records and reject repeated confirmation. Correct a recorded payment by editing it; deleting a linked payment is blocked to preserve the occurrence audit trail. Template edits affect future entries, not past payment values. Archive a vehicle rather than deleting its recurring history. Archived vehicle/category templates are unavailable until restored.

## Automatic local backups

Settings provides enable/disable, daily or weekly scheduling, retention of 1–90 automatic archives, last success/error, **Create automatic backup now**, and archive downloads. Defaults are daily with seven automatic archives retained.

The scheduler begins after the first workspace request, checks every minute, and runs while the local Node server remains open. If the server was closed, an overdue backup is attempted when the application is next opened. This is not a Windows background service.

Each archive includes SQLite records, preferences, receipts and vehicle images. It is validated before retention runs. Only files matching the generated `auto-<timestamp>-<uuid>.vembak` naming pattern are pruned. Manual, pre-import, pre-upgrade, pre-clear and pre-restore recovery copies are preserved. Failed backups keep existing automatic archives and report the error. Downloads restore through the standard inspect/confirm flow.

During a snapshot, reads continue and writes temporarily return a retryable maintenance message. Restore and clear still block reads and writes during replacement. Local backups share the disk's failure risk; keep an additional copy elsewhere.

## Schema and recovery

`0000_initial.sql` remains unchanged. `0001_productivity.sql` transactionally upgrades schema 1 to schema 2, adding recurring templates/occurrences, import-batch retry records, backup policy and supporting constraints/indexes. Existing schema-1 datasets receive a complete `before-schema-2-*.vembak` recovery archive before upgrading. Missing/damaged attachments or an archive outside supported restore limits cancel the upgrade.

Supported schema-1 backups remain restorable: the application validates the original schema and files, upgrades a staged candidate, then uses the normal confirmed replacement and pre-restore backup process. New backups use schema 2. Older application versions cannot open schema-2 datasets; use the pre-upgrade schema-1 archive with the older application if rolling back.

## Verification

- `npm test`: CSV parsing/mapping and recurrence tests alongside existing financial/database/report tests.
- `npm run test:services`: actual Drizzle/better-sqlite3 workflows, including populated migration, preserved receipts, CSV validation/duplicates/retries, explicit recurring payments, retention/failure handling, and old/new backup round trips. All records use disposable temporary storage.
- `node scripts/check-http.cjs`: actual production endpoints and Server Actions on a separate initially empty dataset at port 3107. Also checks CSV export reimport, recurring pages, automatic backup downloads and origin rejection. This harness clears its disposable dataset after the productivity checks; never point it at daily data.
- Typecheck, lint and production build are release checks. HTTP/service success does not establish browser interaction, accessibility or Windows power-loss behavior. Playwright currently stops at `spawn EPERM` in this environment. Chrome was unavailable during this milestone's UI check; no new visual pass is claimed.
