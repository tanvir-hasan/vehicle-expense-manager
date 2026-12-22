import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, dataRoot, assertWritable } from "./db";
import { backupPolicy } from "./db/schema";
import { createBackup, inspectBackup } from "./backup";
const filePattern = /^auto-\d{13}-[a-f0-9-]{36}\.vembak$/;
export function automaticStatus() {
    const policy = getDb().select().from(backupPolicy).get()!;
    const folder = path.join(dataRoot(), "backups");
    const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter(f => filePattern.test(f)).sort().reverse().map(name => ({ name, size: fs.statSync(path.join(folder, name)).size })) : [];
    return { policy, files };
}
type BackupJob = {
    vehicleAutoTimer?: ReturnType<typeof setInterval>;
    vehicleAutoRunning?: boolean;
};
const runtime = globalThis as unknown as { vehicleAccountBackupJobs?: Map<string, BackupJob> };
const jobs = runtime.vehicleAccountBackupJobs ??= new Map<string, BackupJob>();
function job() { const root=dataRoot(); if(!jobs.has(root)) jobs.set(root,{}); return jobs.get(root)!; }
export async function runAutomaticBackup(now = Date.now(), force = false) {
    if (job().vehicleAutoRunning)
        return false;
    try {
        assertWritable();
    }
    catch {
        return false;
    }
    job().vehicleAutoRunning = true;
    try {
        const { policy } = automaticStatus();
        if (!policy.enabled || !force && policy.lastSuccessAt !== null && now - policy.lastSuccessAt < policy.intervalHours * 3600000)
            return false;
        const bytes = await createBackup();
        inspectBackup(bytes);
        const folder = path.join(dataRoot(), "backups");
        fs.mkdirSync(folder, { recursive: true });
        const name = `auto-${String(now).padStart(13, "0")}-${randomUUID()}.vembak`;
        const target = path.join(folder, name);
        const staging = target + ".tmp";
        try {
            fs.writeFileSync(staging, bytes, { flag: "wx" });
            fs.renameSync(staging, target);
        }
        finally {
            if (fs.existsSync(staging))
                fs.unlinkSync(staging);
        }
        getDb().update(backupPolicy).set({ lastSuccessAt: now, lastError: null }).where(eq(backupPolicy.id, 1)).run();
        // Only automatic archives are pruned, and only after a new verified archive exists.
        const old = fs.readdirSync(folder).filter(f => filePattern.test(f)).sort().reverse().slice(policy.retention);
        for (const file of old)
            fs.unlinkSync(path.join(folder, file));
        return true;
    }
    catch (error) {
        try {
            getDb().update(backupPolicy).set({ lastError: (error instanceof Error ? error.message : "Backup failed.").slice(0, 500) }).where(eq(backupPolicy.id, 1)).run();
        }
        catch { /* a later status check can report a storage failure */ }
        return false;
    }
    finally {
        job().vehicleAutoRunning = false;
    }
}
export function startAutomaticBackups() {
    if (job().vehicleAutoTimer)
        return;
    const initial = setTimeout(() => { void runAutomaticBackup(); }, 1000);
    initial.unref();
    job().vehicleAutoTimer = setInterval(() => { void runAutomaticBackup(); }, 60000);
    job().vehicleAutoTimer!.unref();
}
export function automaticFile(name: string) {
    if (!filePattern.test(name))
        throw new Error("Invalid automatic backup name.");
    return path.join(dataRoot(), "backups", name);
}
