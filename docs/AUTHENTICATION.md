# Local accounts and public landing page

The user approved multiple local accounts on 2026-12-22. This replaces the original no-authentication constraint; cloud services and external databases remain excluded.

## Using the application

`/` is the public landing page, with a sticky header, hero and illustrative dashboard preview, features/services, how-it-works steps, local-data section, closing CTA and footer. Its example figures never enter SQLite or read an account's records. Layouts adapt to desktop and small screens without external images or fonts.

Choose **Create your workspace** to register a display name, local username and password. Sign in at `/login`. Usernames are case-insensitive, 3–40 ASCII letters/numbers/dots/underscores/hyphens, starting with a letter or number. Passwords accept 12–128 characters, including spaces. No email, email verification or external identity provider is used. The top-right sign-out control ends the current session. Settings includes password change, which ends every session for that account. There is no email-based password recovery; keep the local password safely.

## Existing workspace ownership

Stop the older server, build and restart before first setup. The existing database and files are not moved or overwritten. If an unclaimed `APP_DATA_DIR/active/vehicle-expenses.sqlite` exists, registration displays an ownership confirmation and the path to `APP_DATA_DIR/security/first-account-code.txt`. The owner opens that local file themselves and enters the code while creating the first account. The code is never returned by an API or logged. Registration without the correct code and explicit confirmation cannot claim the existing workspace.

That first account maps to the original root (`workspace_key=legacy`). Other accounts receive new UUID-named workspace folders with empty ledgers. If no legacy dataset exists, the first account also receives a new folder. The application never assigns an existing account's dataset to a later registrant.

## Storage and isolation

```text
APP_DATA_DIR/
  security/accounts.sqlite                 # account registry, session digests and attempt counters
  security/first-account-code.txt          # only when legacy ownership needs confirmation
  active/                                 # original dataset, only its confirmed owner can open it
  backups/                                # original owner's recovery/automatic archives
  accounts/<generated-account-uuid>/
    active/vehicle-expenses.sqlite
    active/attachments/
    backups/
    instance.lock
```

The registry has its own reviewed SQL migration (`drizzle/auth/0000_accounts.sql`), independent of the business schema, which remains version 2. Account IDs and paths come from verified server-side sessions, never submitted account/tenant identifiers. An AsyncLocalStorage context carries the account root through each request and scheduled job. Database connections, maintenance gates, ownership locks and automatic-backup jobs are keyed by that root. Access outside a workspace context throws rather than falling back to another user's database.

Every workspace page and layout checks its session; Server Actions and all record/file/import/export/theme/backup handlers independently check sessions too. Anonymous pages redirect to sign-in and private APIs return 401. Record lookups only query that account's SQLite file. Downloads use private/no-store responses. Authentication transitions use full navigation to discard the old account's client router cache; restored back/forward snapshots reload. Theme storage is keyed by account ID.

## Credentials and sessions

- Passwords use Node's built-in asynchronous scrypt, random 16-byte salts, constant-time comparison and a versioned encoding. Current parameters: N=32768, r=8, p=3, 64-byte output. At most two password operations run simultaneously.
- Opaque sessions use 32 random bytes; only token digests are stored. Cookies are HttpOnly, SameSite=Strict, host-only and expire after 12 hours. Signing in rotates the current token. Expiration, logout and password changes are enforced against the registry on the server.
- Persistent attempt windows limit registration, sign-in and password changes. Sign-in failures use a generic message and unknown usernames still perform password-derivation work. Session issuance rechecks credentials transactionally so a concurrent password change cannot issue a session using an obsolete password.
- Mutation endpoints retain loopback Host, matching Origin and Fetch-Site checks. For the local HTTP server, AUTH_COOKIE_SECURE defaults to false. Set it to true only with HTTPS. Binding remains loopback; this implementation is not an Internet deployment configuration.

Next's installed authentication guide recommends an auth library for broader identity requirements. This deliberately limited local flow uses the existing SQLite driver and established Node cryptographic functions without additional dependencies. It does not include social login, email recovery, roles or MFA. References: [Next.js authentication](https://nextjs.org/docs/app/guides/authentication), [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Node crypto](https://nodejs.org/api/crypto.html).

## Backups and operational limits

In-app backups, restores, JSON/CSV exports and clear-data affect only the signed-in workspace. A restore imports account data into that workspace; it cannot replace identities or another account's files. Registry/passwords/sessions are intentionally excluded from portable `.vembak` archives. Users can restore their own backup after creating a new local account on another installation. Someone holding a backup can inspect its unencrypted records/files; account sign-in does not encrypt archives or protect files from an OS administrator.

For a complete installation recovery, stop **all** application servers and copy the **entire APP_DATA_DIR**, including security/ and every account folder. Never copy only a live SQLite main file. Do not delete the account registry to reset a forgotten password: that breaks ownership mappings. Native packaging, Windows ACL administration, account deletion/administration and offline password recovery tooling are outside this milestone.

## Verification

- `npm test`: 26 tests, including password salting, correct/incorrect verification and bounds, plus existing financial/database/reporting tests.
- `npm run test:services`: existing real Drizzle/better-sqlite3 business workflows run within an explicit disposable workspace; only the Next/auth request boundary is mocked.
- `node scripts/prepare-auth-fixture.cjs`: creates a **new** legacy fixture under .test-data and records its path in .test-data/auth-http-root.txt. It never accepts an existing target.
- Start a separate production server on port 3107 with APP_DATA_DIR set to that path. Set E2E_AUTH_DATA_DIR to the same path, then run `node scripts/check-auth-http.cjs`. It verifies landing sections, anonymous rejection, ownership setup, two-account vehicle/receipt/export isolation, concurrent requests, backup scope, sign-in/out, multi-session password revocation, expiration and persistent limits. This test directly expires its own fixture session to verify rejection. Never use daily data.
- `node scripts/check-http.cjs`: creates its own local test account on that disposable server and verifies the existing production workflows plus productivity features. Its cleanup stays within that account.
- Existing Playwright workflows now register isolated test accounts; new tests cover landing responsiveness/sticky navigation and registration/sign-in/out. Browser execution remains subject to this environment's process-launch restriction; HTTP success is not visual or accessibility verification.
