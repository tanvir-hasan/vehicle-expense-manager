import { NextResponse } from "next/server";
import { validateLocalRequest } from "@/lib/security";
import { registerAccount, loginAccount, logoutAccount, changePassword, AuthenticationError } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ operation: string }> }) {
  try {
    await validateLocalRequest(true);
    const { operation } = await context.params;
    if (operation === "logout") { await logoutAccount(); return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } }); }
    if (Number(request.headers.get("content-length") ?? 0) > 4096) throw new Error("Account request is too large.");
    const input = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid account request.");
    if (operation === "register") await registerAccount(input);
    else if (operation === "login") await loginAccount(input);
    else if (operation === "password") await changePassword(input);
    else return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Account request failed." }, { status: error instanceof AuthenticationError ? 401 : 400, headers: { "Cache-Control": "no-store" } });
  }
}
