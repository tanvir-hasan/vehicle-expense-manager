# Local operation and recovery

## First launch

Use Node 24.12+ or a supported newer LTS with compatible native better-sqlite3 binaries. Install the manifest with npm, resolve/pin reviewed versions and commit the generated lockfile. The current environment cannot access npm; installation must succeed before these instructions can launch the UI.

Copy `.env.example` to `.env`. APP_DATA_DIR defaults to `./data`. Use a private writable local directory, never public/, .next/, a synced live database or a network share. The app creates `active/vehicle-expenses.sqlite` and `active/attachments/` on the first runtime request. No data is created during the production build. Standard categories/settings are seeded; financial records are not.

Run `npm run build`, then `npm start`. Open http://127.0.0.1:3000. Keep the terminal running while using the application; Ctrl+C stops it. Use `npm run dev` only for development. Both commands bind loopback. Do not expose the unauthenticated server on the LAN or through a public tunnel.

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
- After build, `npx playwright install chromium` then `npm run test:e2e`: production server and browser workflow tests use a separate temporary dataset on port 3107.

Native desktop installation, autostart, signed updates and a background server lifecycle are not included. The browser and Node process are both required.
