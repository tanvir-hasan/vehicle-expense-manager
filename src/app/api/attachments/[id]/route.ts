import { accountRoute } from "@/lib/account-route";
import { eq } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import { getDb, activeRoot } from "@/lib/db";
import { attachments } from "@/lib/db/schema";
import { localRequest } from "@/lib/security";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handleGET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await localRequest();
    const { id } = await params;
    const a = getDb().select().from(attachments).where(eq(attachments.id, id)).get();
    if (!a || !/^[a-f0-9-]{36}$/.test(a.storageKey))
      return new Response("Not found", { status: 404 });
    const download =
      new URL(request.url).searchParams.has("download") || a.mime === "application/pdf";
    return new Response(
      new Uint8Array(fs.readFileSync(path.join(activeRoot(), "attachments", a.storageKey))),
      {
        headers: {
          "Content-Type": a.mime,
          "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(a.originalName)}`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      },
    );
  } catch {
    return new Response("Attachment unavailable", { status: 404 });
  }
}

export const GET = accountRoute(handleGET);
