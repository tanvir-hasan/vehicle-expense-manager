# Vehicle Expense Manager

A desktop-first personal vehicle ledger built with Next.js, React, TypeScript, Tailwind, Drizzle and local SQLite. No accounts, cloud database or external backend.

The approved application is now implemented in source: vehicles, expenses, fuel, maintenance, dashboard, history, reports, settings, private receipts/images and complete backup/restore. The UI follows the supplied reference with a quieter palette and spacious desktop layout. No fake financial records are seeded.

**Build status:** npm registry access is blocked in this environment. Project dependencies and a lockfile are not installed, so the full build and browser UI have not been verified. Seventeen calculation/database tests and the actual Drizzle/better-sqlite3 server workflow smoke passed using available local tooling. See [implementation status](docs/IMPLEMENTATION_STATUS.md) for exact evidence and remaining release checks.

## Run after dependencies are available

Use supported Node 24.12+ with compatible native better-sqlite3 binaries.

1. Run `npm install`, review/pin resolved versions and keep package-lock.json for future `npm ci` installs.
2. Copy `.env.example` to `.env`; choose a private writable APP_DATA_DIR (default ./data).
3. Run `npm test`, `npm run test:services`, `npm run typecheck`, `npm run lint`, and `npm run build`.
4. Run `npm start` and open http://127.0.0.1:3000. For development use `npm run dev`.

Keep the Node server running while using the application. It binds to loopback and requires no internet for routine use after installation. This is a local web application, not a packaged native Windows application.

The first runtime request creates the initial database in APP_DATA_DIR/active and seeds settings/categories only. Do not use an unverified build as the sole copy of important financial records.

## Documentation

- [Implementation status and limitations](docs/IMPLEMENTATION_STATUS.md)
- [Local startup, backup and recovery](docs/LOCAL_OPERATIONS.md)
- [Project overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Technology choices and official references](docs/TECH_STACK.md)
- [UI/UX specification](docs/UI_UX_DESIGN.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)

The planning documents describe the approved target; implementation status records what has been built and verified. Initial schema SQL is reviewed and versioned; future migrations require incremental review and upgrade tests rather than blindly regenerating a baseline.
