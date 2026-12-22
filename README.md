# Vehicle Expense Manager

A desktop-first vehicle ledger built with Next.js, React, TypeScript, Tailwind, Drizzle and local SQLite. Multiple local accounts have separate workspaces. No cloud database or external backend is required.

The approved application is now implemented in source: vehicles, expenses, fuel, maintenance, dashboard, history, reports, settings, private receipts/images and complete backup/restore. The UI follows the supplied reference with a quieter palette and spacious desktop layout. No fake financial records are seeded.

CSV import, confirmed recurring fixed expenses and automatic local backups are also implemented. See [how to use them](docs/PRODUCTIVITY_FEATURES.md).

**Validation status:** dependencies are installed and pinned to the existing lockfile. Typecheck, ESLint, production build, 26 unit/database/reporting tests, native service workflows and production HTTP workflows pass. Playwright remains blocked by Windows process-launch permissions. The theme interaction was directly verified in Chrome previously; the new screens and broader layout/accessibility review still need browser verification. See [implementation status](docs/IMPLEMENTATION_STATUS.md) and the [plan coverage audit](docs/PLAN_COVERAGE.md).

## Run locally

The public homepage introduces the application. Create a local account or sign in to open the dashboard. Existing workspace owners must confirm ownership using the local setup-code file shown during first registration; existing records stay in place. See [local accounts and setup](docs/AUTHENTICATION.md). Stop/restart the older server and refresh after this update.

Use supported Node 24.12+ with compatible native better-sqlite3 binaries.

1. Use `npm ci` to install the exact reviewed dependency tree from package-lock.json.
2. Copy `.env.example` to `.env`; choose a private writable APP_DATA_DIR (default ./data).
3. Run `npm test`, `npm run test:services`, `npm run typecheck`, `npm run lint`, and `npm run build`.
4. Run `npm start` and open http://127.0.0.1:3000. For development use `npm run dev`.

Keep the Node server running while using the application. It binds to loopback and requires no internet for routine use after installation. This is a local web application, not a packaged native Windows application.

After updating source, stop the old server with Ctrl+C, build again, run `npm start`, and refresh the open browser page. A running production server does not automatically load source edits. The toolbar theme switch applies immediately and persists in the browser; `/api/preferences/theme` also saves it to SQLite. A failed save is reported without undoing the visible theme.

The first runtime request creates the initial database in APP_DATA_DIR/active and seeds settings/categories only. Do not use an unverified build as the sole copy of important financial records.

## Documentation

- [Implementation status and limitations](docs/IMPLEMENTATION_STATUS.md)
- [Local accounts, existing workspace ownership and landing page](docs/AUTHENTICATION.md)
- [CSV import, recurring expenses and automatic backups](docs/PRODUCTIVITY_FEATURES.md)
- [Local startup, backup and recovery](docs/LOCAL_OPERATIONS.md)
- [Project overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Technology choices and official references](docs/TECH_STACK.md)
- [UI/UX specification](docs/UI_UX_DESIGN.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)

The planning documents describe the approved target; implementation status records what has been built and verified. Initial schema SQL is reviewed and versioned; future migrations require incremental review and upgrade tests rather than blindly regenerating a baseline.
