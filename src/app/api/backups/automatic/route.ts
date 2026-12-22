import { accountRoute } from "@/lib/account-route";
import { NextResponse } from "next/server";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { localRequest } from "@/lib/security";
import { getDb } from "@/lib/db";
import { backupPolicy } from "@/lib/db/schema";
import { automaticFile, automaticStatus, runAutomaticBackup } from "@/lib/automatic-backups";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handleGET(request: Request) {
    try {
        await localRequest();
        const name = new URL(request.url).searchParams.get("file");
        if (name)
            return new Response(new Uint8Array(fs.readFileSync(automaticFile(name))), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
        return NextResponse.json(automaticStatus(), { headers: { "Cache-Control": "no-store" } });
    }
    catch {
        return NextResponse.json({ error: "Automatic backup unavailable." }, { status: 400 });
    }
}
async function handlePOST(request: Request) {
    try {
        await localRequest(true);
        const input = await request.json();
        if (input.action === "run") {
            const result = await runAutomaticBackup(Date.now(), true);
            if (!result)
                throw new Error(automaticStatus().policy.lastError ?? "Enable automatic backups or retry after maintenance finishes.");
        }
        else {
            if (typeof input.enabled !== "boolean" || ![24, 168].includes(input.intervalHours) || !Number.isInteger(input.retention) || input.retention < 1 || input.retention > 90)
                throw new Error("Choose daily or weekly backups and retain between 1 and 90 archives.");
            getDb().update(backupPolicy).set({ enabled: input.enabled, intervalHours: input.intervalHours, retention: input.retention }).where(eq(backupPolicy.id, 1)).run();
        }
        return NextResponse.json(automaticStatus());
    }
    catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save backup preferences." }, { status: 400 });
    }
}

export const GET = accountRoute(handleGET);
export const POST = accountRoute(handlePOST);
