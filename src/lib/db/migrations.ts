import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { gzipSync } from "node:zlib";
import type Database from "better-sqlite3";
export const currentSchemaVersion = 2;
export function migrationSql(version: number) {
    if (version !== 1 && version !== 2)
        throw new Error("Unsupported database version.");
    return fs.readFileSync(path.join(process.cwd(), "drizzle/migrations", version === 1 ? "0000_initial.sql" : "0001_productivity.sql"), "utf8");
}
function fileEntry(key: string, bytes: Buffer) {
    return { key, data: bytes.toString("base64"), size: bytes.length, checksum: createHash("sha256").update(bytes).digest("hex") };
}
export function upgradeDatabase(sqlite: Database.Database, root: string, active: string, protect = true) {
    const version = sqlite.pragma("user_version", { simple: true }) as number;
    if (version > currentSchemaVersion)
        throw new Error("This database requires a newer application version.");
    if (version === currentSchemaVersion)
        return;
    if (version !== 1)
        throw new Error("Initialize the base schema before upgrading.");
    if (protect) {
        const temp = path.join(root, `upgrade-${randomUUID()}.sqlite`);
        try {
            sqlite.prepare("VACUUM INTO ?").run(temp);
            const records = sqlite.prepare("SELECT storage_key,checksum,byte_size FROM attachments").all() as {
                storage_key: string;
                checksum: string;
                byte_size: number;
            }[];
            if (records.length > 10000 || fs.statSync(temp).size + records.reduce((n, r) => n + r.byte_size, 0) > 180 * 1024 * 1024)
                throw new Error("Create an external recovery copy before upgrading: dataset exceeds backup limits.");
            const files = records.map(record => {
                if (!/^[a-f0-9-]{36}$/.test(record.storage_key))
                    throw new Error("Invalid attachment key; upgrade cancelled.");
                const entry = fileEntry(record.storage_key, fs.readFileSync(path.join(active, "attachments", record.storage_key)));
                if (entry.checksum !== record.checksum || entry.size !== record.byte_size)
                    throw new Error("Attachment integrity check failed; upgrade cancelled.");
                return entry;
            });
            const bundle = { format: "vehicle-expenses", version: 1, schema: 1, createdAt: new Date().toISOString(), database: fileEntry("database", fs.readFileSync(temp)), attachments: files };
            const raw = Buffer.from(JSON.stringify(bundle));
            if (raw.length > 256 * 1024 * 1024)
                throw new Error("Pre-upgrade archive exceeds the supported restore limit. Upgrade cancelled.");
            const archive = gzipSync(raw);
            if (archive.length > 100 * 1024 * 1024)
                throw new Error("Pre-upgrade archive exceeds the supported restore limit. Upgrade cancelled.");
            const folder = path.join(root, "backups");
            fs.mkdirSync(folder, { recursive: true });
            fs.writeFileSync(path.join(folder, `before-schema-2-${Date.now()}-${randomUUID()}.vembak`), archive, { flag: "wx" });
        }
        finally {
            if (fs.existsSync(temp))
                fs.unlinkSync(temp);
        }
    }
    sqlite.transaction(() => sqlite.exec(migrationSql(2)))();
}
