import { accountRoute } from "@/lib/account-route";
import { NextResponse } from "next/server";
import { localRequest } from "@/lib/security";
import { importPreview, commitImport } from "@/lib/csv-import";
import { csvFields } from "@/lib/csv";
export const runtime = "nodejs";
async function handleGET(request: Request) { await localRequest(); const mode = new URL(request.url).searchParams.get("mode") === "vehicles" ? "vehicles" : "expenses"; return new Response(Object.keys(csvFields[mode]).join(",") + "\r\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${mode}-import-template.csv"`, "Cache-Control": "no-store" } }); }
async function handlePOST(request: Request) { try {
    await localRequest(true);
    if (Number(request.headers.get("content-length") ?? 0) > 1500000)
        throw new Error("CSV request is too large.");
    const body = await request.json();
    if (body.action === "preview")
        return NextResponse.json(importPreview(body.input));
    if (body.action === "commit" && typeof body.fingerprint === "string")
        return NextResponse.json(await commitImport(body.input, body.fingerprint));
    throw new Error("Unknown import operation.");
}
catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed." }, { status: 400 });
} }

export const GET = accountRoute(handleGET);
export const POST = accountRoute(handlePOST);
