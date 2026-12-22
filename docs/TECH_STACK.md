# Technology choices

## Recommended stack and dependency timing

| Choice | Purpose and justification | Add/verify |
|---|---|---|
| Next.js stable, App Router | Single local server, Server Components/Actions and binary Route Handlers | Foundation; verify registry latest stable before install |
| React + strict TypeScript | Typed UI, DTOs and domain calculations | Foundation; match Next peer dependencies |
| Tailwind CSS 4 + PostCSS | Tokens and consistent responsive styling | Foundation |
| shadcn/ui | Owned accessible primitives rather than a heavy visual framework | Phase 2; CLI copies only required components |
| Lucide React | Consistent small navigation/category icons | Phase 2 |
| Drizzle ORM + drizzle-kit | Typed schema and reviewable SQL migrations | Foundation; stable releases only |
| better-sqlite3 | Local file SQLite, transactions and backup API | Phase 1 native compatibility gate |
| server-only | Guard database/storage imports | Foundation |
| dotenv | Load CLI Drizzle environment; Next loads its own environment | Foundation |
| React Hook Form + Zod + @hookform/resolvers | Forms and shared schemas; authoritative server validation | Phase 3 |
| Sonner | Concise success/failure feedback | Phase 3 |
| date-fns | Calendar range logic and formatting | Phase 3; keep pure date strings distinct from timestamps |
| TanStack React Table | Headless advanced ledger table | Phase 4; server owns query filtering/pagination |
| Recharts | Responsive line/bar/donut charts | Phase 5/7; client islands and accessible data alternatives |
| next-themes | Small light/dark/system controller | Phase 2 if simpler than an equivalent maintained local controller |
| clsx, tailwind-merge, class-variance-authority | Standard shadcn utility/style composition | Only when generated primitives require them |
| Radix primitives or generated shadcn peer packages | Dialog, menu, select and tooltip behavior | Install only components' actual requirements |
| Vitest + Testing Library + user-event + jsdom | Pure logic, database and interactive-component testing | Phase 1 harness / Phase 2 UI |
| Playwright + axe-core integration | Production-browser workflows and accessibility checks | Phase 2 smoke; broaden with workflows |

Do not add Redux, an HTTP client, React Query, a job queue, a chart framework beyond Recharts, or a separate API server. Browser print handles initial PDF export. Select one archive library in Phase 9 after checking maintenance and archive limits; no ZIP/PDF dependency is needed in the planning scaffold.

## Version and execution notes

The manifest now pins the installed lockfile versions, including Next 16.5.3, React 19.3.1, Drizzle 0.45.4 and better-sqlite3 13.2.0. No packages were upgraded during pinning. `npm ls --depth=0`, typecheck and the production build pass with this tree. Use `npm ci` for future installs; a clean install in a fresh environment has not yet been independently exercised.

Node 26.7.0 on Windows was used for the native driver, service and production HTTP checks. The manifest requires Node 24.12+; other supported Node versions still need their own native-driver verification. The user's global Node installation is unchanged. ESLint runs separately from the production build. Next build uses its TypeScript API checker and worker threads because this environment denies spawning its default TypeScript CLI worker; type validation is still enabled.

The scaffold does not fetch Google fonts or external assets. Use Segoe UI/system fonts initially. Disabling telemetry, verifying offline runtime and documenting native installation prerequisites belong to the foundation acceptance checks.

## Official references consulted

- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation): App Router setup and runtime prerequisites.
- [Next.js December 2026 release](https://nextjs.org/blog/december-2026-security-release): patched version baseline; recheck during installation.
- [Drizzle SQLite drivers](https://orm.drizzle.team/docs/sqlite/get-started-sqlite): supported driver choices. Examples may use release candidates; this plan intentionally selects stable releases.
- [Node release status](https://nodejs.org/en/about/previous-releases): supported LTS baseline.
- [shadcn Tailwind 4 guidance](https://ui.shadcn.com/docs/tailwind-v4): React 19/Tailwind 4 integration.
- [SQLite online backup](https://www.sqlite.org/backup.html): consistent live snapshot mechanism.
- [Recharts accessibility](https://github.com/recharts/recharts/wiki/Recharts-and-accessibility): keyboard chart support; always provide a readable numerical alternative.
