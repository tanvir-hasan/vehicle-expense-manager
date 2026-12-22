import "server-only";
import { NextResponse } from "next/server";
import { accountWork, AuthenticationError } from "./auth";
export function accountRoute<P extends unknown[]>(handler: (...args: P) => Response | Promise<Response>) {
  return async (...args: P) => {
    try {
      const response = await accountWork(() => handler(...args));
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.append("Vary", "Cookie");
      return response;
    }
    catch (error) {
      if (error instanceof AuthenticationError) return NextResponse.json({ error: error.message }, { status: 401, headers: { "Cache-Control": "no-store" } });
      throw error;
    }
  };
}
