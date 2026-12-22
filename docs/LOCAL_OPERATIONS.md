# Local operation and recovery

**Local accounts update:** Open the public homepage, then create an account or sign in. Existing workspace owners confirm ownership using the code file named on first registration; do not share that code. Later accounts get separate empty workspace folders. In-app backup/restore/clear only affect the signed-in workspace; credentials and sessions are excluded from portable archives. Stop all servers and copy the entire APP_DATA_DIR (including security/ and accounts/) for installation recovery. See [AUTHENTICATION.md](AUTHENTICATION.md). Older single-workspace path references below describe the legacy owner's dataset.

## First launch

Use Node 24.12+ or a supported newer LTS with compatible native better-sqlite3 binaries. Run `npm ci` using the pinned manifest and lockfile. The installed tree has been verified on Node 26.7.0 / Windows; a clean-machine install and other Node versions still require their own native compatibility check.

Copy `.env.example` to `.env`. APP_DATA_DIR defaults to `./data`. Use a private writable local directory, never public/, .next/, a synced live database or a network share. The app creates `active/vehicle-expenses.sqlite` and `active/attachments/` on the first runtime request. No data is created during the production build. Standard categories/settings are seeded; financial records are not.

Run `npm run build`, then `npm start`. Open http://127.0.0.1:3000. Keep the terminal running while using the application; Ctrl+C stops it. Use `npm run dev` only for development. Both commands bind loopback. Do not expose the unauthenticated server on the LAN or through a public tunnel.

When updating, stop the existing production server with Ctrl+C before building, then run `npm start` and refresh the browser. Source edits do not update a running production process. If Windows denies stopping it, use the terminal/account that launched it; do not stop unrelated Node processes. The build keeps type checking enabled using the TypeScript API checker and worker threads.

The theme toolbar updates the browser immediately and saves through `/api/preferences/theme`. Browser storage retains an explicit choice across navigation/reload; the database preference is the default for a browser without a saved choice. A save failure shows an error while preserving the visible browser choice. Appearance in Settings can still select light, dark or system; system follows OS changes.

Set the desired currency in Settings before entering purchase prices or expenses. Monetary records lock the dataset's currency; changing display units does not convert money. Add a vehicle and a dated odometer baseline, then record expenses.

## Backup and restore

Settings → Download backup creates a complete .vembak file with records, settings, receipts and images. Save a copy on another device. JSON contains records and file metadata; CSV is a report. Neither includes attachment bytes.

To restore, choose the .vembak file and inspect it. Review the record counts, type RESTORE, and confirm replacement. A complete pre-restore backup is saved in APP_DATA_DIR/backups. The old active dataset is retained as `retained-<timestamp>` after success. All writes are blocked while maintenance runs; wait and retry after completion.

Clear records requires CLEAR and creates a recovery backup first. It removes financial/vehicle/reminder/attachment records and custom categories, while keeping general preferences. Old backup files and retained recovery directories are kept intentionally; remove them manually only after checking a verified backup.

## Recovery

Never copy only an open SQLite main file: active writes may be in its WAL. Use the in-app backup operation. When the server is fully stopped, copying the **entire** data directory preserves the database, WAL if present, files and recovery copies.

If startup reports another instance, stop that server first. A stale PID lock is checked automatically. Do not delete a lock while another process is using the dataset. Restore interruptions are detected through restore-journal.json: startup recovers rollback/ where present and retains the interrupted candidate. Do not edit database files or the journal while the app runs.

If files are missing/corrupt, stop the app, copy the entire data directory somewhere safe, and use a previously verified complete backup. Do not clear data to resolve a startup error. Newer schema backups require a compatible application version.

## Checks

- `npm test`: calculation and actual SQLite constraint tests, no npm packages required on the supported Node version.
- `npm run test:services`: actual transactional service workflows against disposable temporary storage; installed dependencies and TypeScript required.
- `npm run typecheck`, `npm run lint`, `npm run build`: required before release.
- Start a separate production server with a disposable APP_DATA_DIR and port 3107, then `node scripts/check-http.cjs` verifies actual HTTP/theme/Server Action/report/backup/import/recurring flows. It refuses an initially populated dataset and clears the disposable dataset after the productivity checks. Never target the daily dataset.
- After build, `npx playwright install chromium` then `npm run test:e2e`: production server and browser workflow tests use a separate temporary dataset on port 3107.

Native desktop installation, autostart, signed updates and a background server lifecycle are not included. The browser and Node process are both required.

## Productivity milestone

See [PRODUCTIVITY_FEATURES.md](PRODUCTIVITY_FEATURES.md) for CSV formats, recurring payments and automatic backup controls. The first runtime request upgrades older schema-1 datasets after saving a complete `before-schema-2-*.vembak` archive. Keep that archive if rolling back to an older application version. Schema-1 backups remain restorable in this version.

Automatic backups default to daily, retaining seven automatic archives. Configure them in Settings; they run while the local server is open after a workspace request and catch up when the app next opens. Reads continue during snapshots; writes briefly require retry. Restore/clear remain exclusive. Protected recovery archives are never pruned automatically.
