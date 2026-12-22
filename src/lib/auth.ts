import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import Database from "better-sqlite3";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { baseDataRoot, accountRoot, usingWorkspace, validateStorageRoot } from "./storage-context";
import { hashPassword, verifyPassword } from "./passwords";

export const sessionCookie = "vem_session";
const sessionSeconds = 12 * 60 * 60;
const runtime = globalThis as unknown as { vehicleAuthDb?: Database.Database; vehicleAuthBusy?: number };
type Account = { id: string; username: string; displayName: string; workspaceKey: string };
type StoredAccount = Account & { passwordHash: string };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export class AuthenticationError extends Error {}
export function authDb() {
  if (runtime.vehicleAuthDb) return runtime.vehicleAuthDb;
  validateStorageRoot(baseDataRoot);
  fs.mkdirSync(path.join(baseDataRoot, "security"), { recursive: true });
  const db = new Database(path.join(baseDataRoot, "security", "accounts.sqlite"));
  db.pragma("foreign_keys=ON"); db.pragma("journal_mode=WAL"); db.pragma("synchronous=FULL"); db.pragma("busy_timeout=5000");
  if (Number(db.pragma("user_version", { simple: true })) > 1) { db.close(); throw new Error("Account database requires a newer application version."); }
  db.exec(fs.readFileSync(path.join(process.cwd(), "drizzle/auth/0000_accounts.sql"), "utf8"));
  runtime.vehicleAuthDb = db;
  return db;
}
export function registrationInfo() {
  const first = !(authDb().prepare("SELECT id FROM local_accounts LIMIT 1").get());
  const existing = first && fs.existsSync(path.join(baseDataRoot, "active", "vehicle-expenses.sqlite"));
  const setupFile = path.join(baseDataRoot, "security", "first-account-code.txt");
  if (existing && !fs.existsSync(setupFile)) {
    try { fs.writeFileSync(setupFile, randomBytes(24).toString("hex"), { flag: "wx", mode: 0o600 }); }
    catch (error) { if (!fs.existsSync(setupFile)) throw error; }
  }
  return { existing, setupFile: existing ? setupFile : null };
}
function attempt(bucket: string, limit: number) {
  const db = authDb(), now = Date.now();
  db.prepare("DELETE FROM auth_attempts WHERE expires_at<=?").run(now);
  const count = db.transaction(() => {
    db.prepare("INSERT INTO auth_attempts VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1").run(bucket, now + 15 * 60 * 1000);
    return (db.prepare("SELECT attempts FROM auth_attempts WHERE bucket=?").get(bucket) as { attempts: number }).attempts;
  })();
  if (count > limit) throw new Error("Too many attempts. Please wait 15 minutes and try again.");
}
async function passwordWork<T>(work: () => Promise<T>) {
  if ((runtime.vehicleAuthBusy ?? 0) >= 2) throw new Error("Sign-in is busy. Please retry in a moment.");
  runtime.vehicleAuthBusy = (runtime.vehicleAuthBusy ?? 0) + 1;
  try { return await work(); } finally { runtime.vehicleAuthBusy!--; }
}
function usernameOf(value: unknown) {
  const username = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) throw new Error("Use 3–40 letters, numbers, dots, underscores or hyphens for your username.");
  return username;
}
async function issueSession(accountId: string, expectedHash: string) {
  const db = authDb(), now = Date.now(), token = randomBytes(32).toString("hex");
  const cookieStore = await cookies();
  const old = cookieStore.get(sessionCookie)?.value;
  db.transaction(() => {
    const account = db.prepare("SELECT password_hash FROM local_accounts WHERE id=?").get(accountId) as {password_hash:string} | undefined;
    if (!account || account.password_hash !== expectedHash) throw new Error("Account credentials changed. Please sign in again.");
    if (old) db.prepare("DELETE FROM local_sessions WHERE token_hash=?").run(digest(old));
    db.prepare("DELETE FROM local_sessions WHERE expires_at<=?").run(now);
    db.prepare("INSERT INTO local_sessions VALUES(?,?,?,?)").run(digest(token), accountId, now, now + sessionSeconds * 1000);
  })();
  cookieStore.set(sessionCookie, token, { httpOnly: true, sameSite: "strict", secure: process.env.AUTH_COOKIE_SECURE === "true", path: "/", maxAge: sessionSeconds });
}
export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return authDb().prepare("SELECT a.id,a.username,a.display_name AS displayName,a.workspace_key AS workspaceKey FROM local_sessions s JOIN local_accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?").get(digest(token), Date.now()) as Account | undefined ?? null;
}
export async function requireAccount() {
  const account = await currentAccount();
  if (!account) throw new AuthenticationError("Sign in to open your workspace.");
  return account;
}
export async function accountWork<T>(work: () => T) {
  const account = await requireAccount();
  return usingWorkspace(accountRoot(account.workspaceKey), work);
}
export async function actionWork<T extends { ok: boolean; message: string }>(work: () => Promise<T>) {
  try { return await accountWork(work); }
  catch(error) {
    if(error instanceof AuthenticationError) return {ok:false,message:"Your session has expired. Sign in again to save your changes."};
    throw error;
  }
}
export async function pageWork<T>(work: () => T) {
  const account = await currentAccount();
  if (!account) redirect("/login");
  return usingWorkspace(accountRoot(account!.workspaceKey), work);
}
export async function registerAccount(input: Record<string, unknown>) {
  attempt("register", 15);
  const username = usernameOf(input.username);
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  if (!displayName || displayName.length > 80) throw new Error("Enter a display name up to 80 characters.");
  if (typeof input.password !== "string" || input.password !== input.confirmPassword) throw new Error("Passwords must match.");
  const info = registrationInfo();
  if (info.existing) {
    if (input.claimExisting !== true || typeof input.setupCode !== "string") throw new Error("Confirm ownership of the existing workspace and enter its local setup code.");
    const expected = digest(fs.readFileSync(info.setupFile!, "utf8").trim());
    if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(digest(input.setupCode.trim()), "hex"))) throw new Error("The local setup code is incorrect.");
  }
  const passwordHash = await passwordWork(() => hashPassword(input.password as string));
  const id = randomUUID(), now = Date.now(), db = authDb();
  db.transaction(() => {
    if (db.prepare("SELECT id FROM local_accounts WHERE username=?").get(username)) throw new Error("That username is unavailable.");
    const first = !db.prepare("SELECT id FROM local_accounts LIMIT 1").get();
    if (first && fs.existsSync(path.join(baseDataRoot, "active", "vehicle-expenses.sqlite")) && !info.existing) throw new Error("An existing workspace appeared. Reload and confirm ownership before continuing.");
    if (!first && info.existing) throw new Error("The first account has already been created. Reload to create a separate workspace.");
    db.prepare("INSERT INTO local_accounts VALUES(?,?,?,?,?,?,?)").run(id, username, displayName, passwordHash, first && info.existing ? "legacy" : id, now, now);
  })();
  await issueSession(id, passwordHash);
}
export async function loginAccount(input: Record<string, unknown>) {
  attempt("login-global", 60);
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase().slice(0, 40) : "";
  attempt("login:" + digest(username), 10);
  const account = authDb().prepare("SELECT id,username,display_name AS displayName,password_hash AS passwordHash,workspace_key AS workspaceKey FROM local_accounts WHERE username=?").get(username) as StoredAccount | undefined;
  const password = typeof input.password === "string" ? input.password : "";
  // Unknown accounts still perform the same KDF work. Never store plaintext passwords.
  const dummy = "scrypt-v1$" + "0".repeat(32) + "$" + "0".repeat(128);
  const valid = await passwordWork(() => verifyPassword(password, account?.passwordHash ?? dummy));
  if (!account || !valid) throw new Error("Username or password is incorrect.");
  authDb().prepare("DELETE FROM auth_attempts WHERE bucket=?").run("login:" + digest(username));
  await issueSession(account.id, account.passwordHash);
}
export async function logoutAccount() {
  const store = await cookies(), token = store.get(sessionCookie)?.value;
  if (token) authDb().prepare("DELETE FROM local_sessions WHERE token_hash=?").run(digest(token));
  store.set(sessionCookie, "", { httpOnly: true, sameSite: "strict", secure: process.env.AUTH_COOKIE_SECURE === "true", path: "/", maxAge: 0 });
}
export async function changePassword(input: Record<string, unknown>) {
  const account = await requireAccount();
  attempt("change:" + account.id, 10);
  const row = authDb().prepare("SELECT password_hash AS hash FROM local_accounts WHERE id=?").get(account.id) as { hash: string };
  if (typeof input.currentPassword !== "string" || typeof input.password !== "string" || input.password !== input.confirmPassword) throw new Error("Enter your current password and matching new passwords.");
  const replacement = await passwordWork(async () => {
    if (!await verifyPassword(input.currentPassword as string, row.hash)) throw new Error("Current password is incorrect.");
    return hashPassword(input.password as string);
  });
  authDb().transaction(() => {
    const result=authDb().prepare("UPDATE local_accounts SET password_hash=?,updated_at=? WHERE id=? AND password_hash=?").run(replacement,Date.now(),account.id,row.hash);
    if(!result.changes) throw new Error("Account changed. Sign in again before retrying.");
    authDb().prepare("DELETE FROM local_sessions WHERE account_id=?").run(account.id);
  })();
  await logoutAccount();
}
