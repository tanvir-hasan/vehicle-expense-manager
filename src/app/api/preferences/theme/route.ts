import { accountRoute } from "@/lib/account-route";
import { NextResponse } from "next/server";
import { saveTheme } from "@/lib/mutations";
export const runtime = "nodejs";
async function handlePOST(request: Request) {
  try {
    const input = await request.json();
    const result = await saveTheme(typeof input?.theme === "string" ? input.theme : "");
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid appearance request." }, { status: 400 });
  }
}

export const POST = accountRoute(handlePOST);
