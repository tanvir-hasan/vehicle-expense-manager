# Application architecture

## Runtime and boundaries

A single Next.js App Router application runs on the local Node runtime. SQLite and private files are accessible exclusively from server-only modules. No Edge runtime, static export, remote backend, or serverless filesystem deployment. The root route is now a public landing page; registration/sign-in precede the protected dashboard.

The user approved multiple local accounts on 2026-12-22, replacing the original no-authentication boundary. A separate local SQLite registry stores credential hashes, session digests and rate counters. Each verified session resolves to one workspace root through AsyncLocalStorage. Connections, files, maintenance gates and background backup jobs are isolated by that root. Page/layout wrappers, Server Action guards and Route Handler wrappers check sessions independently; storage without a workspace context fails closed. See [AUTHENTICATION.md](AUTHENTICATION.md) for ownership setup, storage paths, session details and installation recovery.

```mermaid
flowchart LR
  UI[Server pages and small client islands] --> Actions[Validated Server Actions]
  UI --> Reads[Query services]
  HTTP[Upload / download / export handlers] --> Services[Business services]
  Actions --> Services
  Services --> DB[Drizzle / SQLite]
  Reads --> DB
  Services --> Files[Private local file storage]
```

Server Components own initial reads. Client islands provide forms, charts, table controls, theme controls and dialogs. Server Actions handle ordinary writes; Route Handlers handle binary uploads/downloads, CSV and backup operations. Both call the same services and Zod schemas. Services return serializable discriminated results with field errors; logs omit receipt contents and sensitive free text. No generic repository framework or internal HTTP calls from server pages.

## Proposed folder structure

```text
src/
  app/
    layout.tsx, globals.css, page.tsx
    (workspace)/
      layout.tsx
      dashboard/ vehicles/ expenses/ fuel/ maintenance/
      history/ reports/ settings/ about/
    api/attachments/ api/exports/ api/backups/
  components/
    layout/ navigation/ dashboard/ vehicles/ expenses/
    fuel/ maintenance/ reports/ shared/ ui/
  lib/
    db/                 # schema, lazy connection, migration runner
    services/           # transactional mutations and query functions by domain
    validations/        # shared input schemas; server is authoritative
    calculations/       # pure money, distance, fuel, reminder calculations
    storage/            # private paths, upload lifecycle, backup and restore
    utilities/          # formatting, date range parsing, result types
  types/                # shared DTOs only where inference is insufficient
drizzle/migrations/     # reviewed SQL and migration metadata
public/                # static application assets only
tests/unit/ database/ integration/ e2e/ fixtures/
docs/
data/                  # development default, ignored; never public
  vehicle-expenses.sqlite
  attachments/
  backups/
  staging/
```

The application source now implements this architecture with shared domain modules: `lib/services.ts` for reads, `lib/mutations.ts` for transactional writes, `lib/backup.ts` for recovery, and thin Server Actions in `app/actions.ts`. See IMPLEMENTATION_STATUS.md for the verified scope and remaining checks.

## Mutation lifecycle

Parse untrusted input, validate relation ownership and domain rules, execute a short SQLite transaction, commit, invalidate relevant paths, return a success result and show Sonner notification. Pending buttons prevent accidental clicks; a unique persisted submission key on expense creation prevents replay after timeout. Edits use revision-based optimistic concurrency across browser tabs. Never hold a transaction open across filesystem work or network calls.

Fuel/service create, edit and delete modify their expense and extension atomically. Changing an expense kind requires a validated transition that removes/replaces the extension in the same transaction. Common expense edit screens delegate specialized fields rather than leaving invalid detail rows. Archiving disables new entries for the vehicle until restored, while all history and reports remain accessible.

Read filters are normalized on the server. Sorting uses allowlisted SQL columns and a stable ID tiebreaker. Pagination defaults to 25, caps at 100. All reports reuse the same aggregation functions as dashboard and CSV. Dataset reads are dynamic with no persistent Next.js data cache initially; never allow a build to create a database or cache personal records. Revalidate after writes to refresh mounted views.

## Storage and startup

APP_DATA_DIR resolves once on the server. Default `./data` is for local development; a future launcher should choose a per-user writable directory such as `%LOCALAPPDATA%/VehicleExpenseManager`. Do not store records in source-controlled paths, public/, .next/, temporary directories or a network share.

After approval implement lazy connection creation, foreign_keys=ON on every connection, WAL, synchronous=FULL and a bounded busy timeout (initially 5 seconds). Reuse a process connection during hot reload; close explicitly for restore/shutdown. One process owns the dataset. An application maintenance gate serializes backup/restore, migration and clearing against all writes and attachment changes.

Startup creates directories, checks write permission and schema compatibility, acquires single-instance ownership and runs reviewed migrations with a pre-migration snapshot. Failure must preserve originals and show recovery instructions. Never run Drizzle push automatically. Preview/build does not migrate. Migration application and connection modules will be implemented only after schema approval.

## Private attachments

Use generated storage identifiers, not user filenames. Store only relative keys, MIME, length and original display name in SQLite. Validate extension, MIME and signature, file size and ownership; reject traversal and unsupported types. Serve through controlled handlers with download headers and nosniff; never resolve arbitrary client paths. Stage files, commit metadata transactionally, then finalize; compensate failures and reconcile staged/orphan files after interruption. Deletion queues file cleanup after DB commit.

## Backup and restore protocol

1. Acquire maintenance gate; finish active writes and stop attachment mutations. Use SQLite online backup API for a consistent database snapshot rather than copying a live WAL database.
2. Package snapshot, referenced attachments and a manifest with format version, schema version, app version, counts, sizes and checksums. A ZIP library is justified only in Phase 9; select one maintained library then.
3. Validate a backup by restoring into an isolated temporary dataset and checking SQLite integrity and foreign keys. A database-only export is explicitly labeled incomplete if attachments exist.
4. For restore, inspect archive size/entry limits, safe paths, file signatures, manifest and checksums. Reject unsupported newer schemas and malformed/missing files. Never execute SQL supplied as a text import.
5. Present dataset counts and replacement consequences; require explicit confirmation. Create a recoverable pre-restore backup, close connections, stage migrations on the candidate and validate again.
6. Swap complete datasets using same-volume staging plus a recovery journal. Windows directory swaps are not assumed to be one atomic operation. Retain original until new dataset opens and passes checks; on failure or interrupted startup recover from journal. Reopen and refresh pages only after success.

Clear-data follows the same maintenance/backup discipline and typed confirmation. Clearing financial data resets to empty vehicles/ledger while retaining default categories; state explicitly whether settings also reset. JSON application export is versioned interchange, CSV is reporting, and neither substitutes for a verified complete backup.

## Future desktop packaging

The production Next.js server still needs startup, shutdown and a browser. A future Electron/Tauri or launcher project must manage loopback port selection, single-instance locking, app data location, native driver rebuilds, signed updates and migration rollback. Keep storage and calculations independent of React so that packaging can reuse them. No native wrapper is part of v1.
