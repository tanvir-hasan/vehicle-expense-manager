import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { connection, closeDb, dataRoot, activeRoot, setMaintenance, assertWritable } from "./db";
import { digest } from "./attachments";
import { currentSchemaVersion, migrationSql, upgradeDatabase } from "./db/migrations";
type FileEntry = { key: string; data: string; checksum: string; size: number };
type Bundle = {
  format: "vehicle-expenses";
  version: 1;
  schema: number;
  createdAt: string;
  database: FileEntry;
  attachments: FileEntry[];
};
const expectedSchemas = new Map<number,string>();
function schemaDescription(db: Database.Database) {
  return JSON.stringify(
    db
      .prepare(
        "SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name",
      )
      .all(),
  );
}
function trustedSchema(version:number) {
  const cached=expectedSchemas.get(version);if(cached)return cached;
  const db = new Database(":memory:");
  try {
    db.exec(migrationSql(1));if(version===2)db.exec(migrationSql(2));
    const expected=schemaDescription(db);expectedSchemas.set(version,expected);return expected;
  } finally {
    db.close();
  }
}
function entry(key: string, file: string): FileEntry {
  const b = fs.readFileSync(file);
  return { key, data: b.toString("base64"), checksum: digest(b), size: b.length };
}
function decode(e: FileEntry) {
  if (
    !e ||
    typeof e.data !== "string" ||
    typeof e.size !== "number" ||
    e.size < 1 ||
    e.size > 150 * 1024 * 1024
  )
    throw new Error("Invalid backup file size.");
  const b = Buffer.from(e.data, "base64");
  if (b.length !== e.size || digest(b) !== e.checksum) throw new Error("Backup checksum mismatch.");
  return b;
}
function validateDb(file: string) {
  const db = new Database(file, { readonly: true });
  try {
    db.pragma("foreign_keys=ON");
    db.pragma("trusted_schema=OFF");
    const version=db.pragma("user_version",{simple:true}) as number;
    if(![1,2].includes(version))throw new Error("Unsupported database schema. Use a compatible backup.");
    if (schemaDescription(db) !== trustedSchema(version))
      throw new Error("Backup schema differs from the supported application schema.");
    if (
      db.pragma("integrity_check", { simple: true }) !== "ok" ||
      (db.pragma("foreign_key_check") as unknown[]).length
    )
      throw new Error("Backup database failed integrity checks.");
    for (const table of [
      "vehicles",
      "expenses",
      "expense_categories",
      "fuel_logs",
      "maintenance_records",
      "maintenance_reminders",
      "app_settings",
      "attachments",
    ])
      db.prepare(`SELECT * FROM ${table} LIMIT 1`).get();
    const incomplete = db
      .prepare(
        "SELECT id FROM expenses e WHERE (kind='fuel' AND NOT EXISTS(SELECT 1 FROM fuel_logs f WHERE f.expense_id=e.id)) OR (kind='maintenance' AND NOT EXISTS(SELECT 1 FROM maintenance_records m WHERE m.expense_id=e.id)) LIMIT 1",
      )
      .get();
    if (incomplete) throw new Error("Backup contains incomplete expense records.");
    const settings = db.prepare("SELECT * FROM app_settings WHERE id=1").get();
    if (!settings) throw new Error("Backup settings are missing.");
    return {
      vehicles: (db.prepare("SELECT count(*) AS n FROM vehicles").get() as { n: number }).n,
      expenses: (db.prepare("SELECT count(*) AS n FROM expenses").get() as { n: number }).n,
      files: db.prepare("SELECT storage_key,checksum,byte_size FROM attachments").all() as {
        storage_key: string;
        checksum: string;
        byte_size: number;
      }[],
    };
  } finally {
    db.close();
  }
}
async function snapshot(sqlite: Database.Database) {
  const snapshotFile = path.join(dataRoot(), `snapshot-${randomUUID()}.sqlite`);
  try {
    await sqlite.backup(snapshotFile);
    const counts = validateDb(snapshotFile);
    if (
      counts.files.length > 10000 ||
      fs.statSync(snapshotFile).size + counts.files.reduce((sum, f) => sum + f.byte_size, 0) >
        180 * 1024 * 1024
    )
      throw new Error(
        "Dataset exceeds current complete-backup limits (180 MiB of files / 10,000 attachments).",
      );
    const bundle: Bundle = {
      format: "vehicle-expenses",
      version: 1,
      schema: currentSchemaVersion,
      createdAt: new Date().toISOString(),
      database: entry("database", snapshotFile),
      attachments: counts.files.map((a) => {
        if (!/^[a-f0-9-]{36}$/.test(a.storage_key))
          throw new Error("Invalid stored attachment key.");
        const file = entry(a.storage_key, path.join(activeRoot(), "attachments", a.storage_key));
        if (file.checksum !== a.checksum || file.size !== a.byte_size)
          throw new Error(
            "An attachment changed or is damaged. Repair the file before backing up.",
          );
        return file;
      }),
    };
    const raw = Buffer.from(JSON.stringify(bundle));
    if (raw.length > 256 * 1024 * 1024)
      throw new Error("Dataset exceeds the current 256 MiB backup limit.");
    const archive=gzipSync(raw);
    if(archive.length>100*1024*1024)throw new Error("Compressed backup exceeds the supported 100 MiB restore limit.");
    return archive;
  } finally {
    if (fs.existsSync(snapshotFile)) fs.unlinkSync(snapshotFile);
  }
}
function stage(buffer: Buffer) {
  if (buffer.length > 100 * 1024 * 1024)
    throw new Error("Backup exceeds 100 MiB compressed limit.");
  const json = gunzipSync(buffer, { maxOutputLength: 256 * 1024 * 1024 });
  const b = JSON.parse(json.toString()) as Bundle;
  if (
    b.format !== "vehicle-expenses" ||
    b.version !== 1 ||
    ![1,2].includes(b.schema) ||
    !Array.isArray(b.attachments) ||
    b.attachments.length > 10000
  )
    throw new Error("Unsupported backup format.");
  const dir = path.join(dataRoot(), `candidate-${randomUUID()}`);
  fs.mkdirSync(path.join(dir, "attachments"), { recursive: true });
  try {
    fs.writeFileSync(path.join(dir, "vehicle-expenses.sqlite"), decode(b.database));
    const seen = new Set<string>();
    for (const e of b.attachments) {
      if (!/^[a-f0-9-]{36}$/.test(e.key) || seen.has(e.key))
        throw new Error("Invalid or duplicate attachment key.");
      seen.add(e.key);
      fs.writeFileSync(path.join(dir, "attachments", e.key), decode(e), { flag: "wx" });
    }
    const info = validateDb(path.join(dir, "vehicle-expenses.sqlite"));
    const candidate=new Database(path.join(dir,"vehicle-expenses.sqlite"));
    try{
      if(candidate.pragma("user_version",{simple:true})!==b.schema)throw new Error("Backup manifest and database schema disagree.");
      candidate.pragma("foreign_keys=ON");upgradeDatabase(candidate,dataRoot(),dir,false);
    }finally{candidate.close();}
    if (info.files.length !== b.attachments.length) throw new Error("Attachment count mismatch.");
    for (const a of info.files) {
      const e = b.attachments.find((e) => e.key === a.storage_key);
      if (!e || a.checksum !== e.checksum || a.byte_size !== e.size)
        throw new Error("Backup is missing a referenced receipt or image.");
    }
    return { dir, info };
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}
export async function createBackup() {
  assertWritable();
  const { sqlite } = connection();
  setMaintenance(true,false);
  try {
    return await snapshot(sqlite);
  } finally {
    setMaintenance(false);
  }
}
export async function saveRecoveryBackup(prefix:"before-import"){const bytes=await createBackup();const folder=path.join(dataRoot(),"backups");fs.mkdirSync(folder,{recursive:true});const file=path.join(folder,`${prefix}-${Date.now()}-${randomUUID()}.vembak`);fs.writeFileSync(file,bytes,{flag:"wx"});return file;}
export function inspectBackup(buffer: Buffer) {
  connection();
  const result = stage(buffer);
  try {
    return {
      vehicles: result.info.vehicles,
      expenses: result.info.expenses,
      attachments: result.info.files.length,
      checksum: digest(buffer),
    };
  } finally {
    fs.rmSync(result.dir, { recursive: true, force: true });
  }
}
export async function restoreBackup(buffer: Buffer, expected: string) {
  assertWritable();
  const { sqlite } = connection();
  if (digest(buffer) !== expected)
    throw new Error("Backup changed after inspection. Inspect the selected file again.");
  setMaintenance(true);
  let staged: ReturnType<typeof stage> | undefined;
  try {
    staged = stage(buffer);
    const backup = await snapshot(sqlite);
    const backups = path.join(dataRoot(), "backups");
    fs.mkdirSync(backups, { recursive: true });
    fs.writeFileSync(path.join(backups, `before-restore-${Date.now()}.vembak`), backup, {
      flag: "wx",
    });
    const rollback = path.join(dataRoot(), "rollback");
    if (fs.existsSync(rollback))
      throw new Error("An earlier recovery directory exists. Restart to recover before restoring.");
    const journal = path.join(dataRoot(), "restore-journal.json");
    fs.writeFileSync(journal, JSON.stringify({ createdAt: Date.now() }), { flag: "wx" });
    closeDb();
    try {
      fs.renameSync(activeRoot(), rollback);
      fs.renameSync(staged.dir, activeRoot());
      validateDb(path.join(activeRoot(), "vehicle-expenses.sqlite"));
      fs.renameSync(rollback, path.join(dataRoot(), `retained-${Date.now()}`));
      fs.unlinkSync(journal);
    } catch (e) {
      if (fs.existsSync(rollback)) {
        if (fs.existsSync(activeRoot()))
          fs.renameSync(activeRoot(), path.join(dataRoot(), `failed-${Date.now()}`));
        fs.renameSync(rollback, activeRoot());
      }
      if (fs.existsSync(journal)) fs.unlinkSync(journal);
      throw e;
    }
  } finally {
    if (staged && fs.existsSync(/* turbopackIgnore: true */ staged.dir))
      fs.rmSync(staged.dir, { recursive: true, force: true });
    setMaintenance(false);
  }
}
export async function clearData() {
  assertWritable();
  const { sqlite } = connection();
  setMaintenance(true);
  try {
    const backup = await snapshot(sqlite);
    const dir = path.join(dataRoot(), "backups");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `before-clear-${Date.now()}.vembak`), backup, { flag: "wx" });
    const files = sqlite.prepare("SELECT storage_key FROM attachments").all() as {
      storage_key: string;
    }[];
    sqlite.transaction(() => {
      sqlite.exec(
        "DELETE FROM recurring_occurrences; DELETE FROM recurring_templates; DELETE FROM import_batches; DELETE FROM maintenance_reminders; DELETE FROM attachments; DELETE FROM expenses; DELETE FROM vehicles; DELETE FROM expense_categories WHERE system_key IS NULL; UPDATE expense_categories SET archived_at=NULL;",
      );
    })();
    for (const f of files) {
      if (/^[a-f0-9-]{36}$/.test(f.storage_key))
        fs.rmSync(path.join(activeRoot(), "attachments", f.storage_key), { force: true });
    }
  } finally {
    setMaintenance(false);
  }
}
