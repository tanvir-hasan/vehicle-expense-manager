import "server-only";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { defaultCategories } from "./seed";

export const dataRoot = path.resolve(process.env.APP_DATA_DIR ?? "./data");
export const activeRoot = path.join(dataRoot, "active");
export const dbFile = path.join(activeRoot, "vehicle-expenses.sqlite");
const globalDb = globalThis as unknown as {
  vehicleDb?: ReturnType<typeof connect>;
  vehicleMaintenance?: boolean;
  vehicleLock?: boolean;
};
export function assertAvailable() {
  if (globalDb.vehicleMaintenance)
    throw new Error("Data maintenance is in progress. Try again shortly.");
}
export function setMaintenance(value: boolean) {
  globalDb.vehicleMaintenance = value;
}
function acquireLock() {
  if (globalDb.vehicleLock) return;
  for (const name of ["public", ".next", "node_modules", ".git"]) {
    const restricted = path.resolve(name).toLowerCase();
    const target = dataRoot.toLowerCase();
    if (target === restricted || target.startsWith(restricted + path.sep))
      throw new Error(
        "APP_DATA_DIR must be outside served assets, build output and dependency directories.",
      );
  }
  fs.mkdirSync(dataRoot, { recursive: true });
  const lock = path.join(dataRoot, "instance.lock");
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
  } catch {
    const pid = Number(fs.readFileSync(lock, "utf8"));
    let alive = true;
    try {
      process.kill(pid, 0);
    } catch {
      alive = false;
    }
    if (alive && pid !== process.pid)
      throw new Error("This dataset is already open by another application process.");
    fs.writeFileSync(lock, String(process.pid));
  }
  globalDb.vehicleLock = true;
  process.once("exit", () => {
    try {
      fs.unlinkSync(lock);
    } catch {
      /* already released */
    }
  });
}
function recover() {
  const journal = path.join(dataRoot, "restore-journal.json");
  if (!fs.existsSync(journal)) return;
  const rollback = path.join(dataRoot, "rollback");
  // Journal is created before moving active. Presence of rollback means the swap began.
  if (fs.existsSync(rollback)) {
    if (fs.existsSync(activeRoot))
      fs.renameSync(activeRoot, path.join(dataRoot, `interrupted-${Date.now()}`));
    fs.renameSync(rollback, activeRoot);
  }
  fs.unlinkSync(journal);
}
function connect() {
  acquireLock();
  recover();
  fs.mkdirSync(activeRoot, { recursive: true });
  fs.mkdirSync(path.join(activeRoot, "attachments"), { recursive: true });
  const sqlite = new Database(dbFile);
  sqlite.pragma("foreign_keys=ON");
  sqlite.pragma("journal_mode=WAL");
  sqlite.pragma("synchronous=FULL");
  sqlite.pragma("busy_timeout=5000");
  const version = sqlite.pragma("user_version", { simple: true }) as number;
  if (version > 1) {
    sqlite.close();
    throw new Error("This database requires a newer application version.");
  }
  if (version === 0) {
    sqlite.transaction(() => {
      sqlite.exec(
        fs.readFileSync(path.join(process.cwd(), "drizzle/migrations/0000_initial.sql"), "utf8"),
      );
    })();
  }
  const db = drizzle(sqlite, { schema });
  db.transaction((tx) => {
    const now = Date.now();
    tx.insert(schema.settings)
      .values({
        id: 1,
        applicationName: "Vehicle Expense Manager",
        currency: "BDT",
        exponent: 2,
        dateFormat: "dd MMM yyyy",
        distanceUnit: "km",
        volumeUnit: "L",
        theme: "system",
        paymentMethod: "Cash",
        dueSoonDays: 30,
        dueSoonDistanceM: 500000,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
    for (const [group, names] of Object.entries(defaultCategories))
      for (const name of names) {
        tx.insert(schema.categories)
          .values({
            id: randomUUID(),
            name,
            nameKey: name.toLowerCase(),
            group: group as "fuel" | "maintenance" | "other",
            systemKey: `${group}:${name}`,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing()
          .run();
      }
  });
  return { db, sqlite };
}
export function connection() {
  assertAvailable();
  return (globalDb.vehicleDb ??= connect());
}
export function getDb() {
  return connection().db;
}
export function closeDb() {
  globalDb.vehicleDb?.sqlite.close();
  globalDb.vehicleDb = undefined;
}
