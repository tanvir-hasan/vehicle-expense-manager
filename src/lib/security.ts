import "server-only";
import { headers } from "next/headers";
export async function localRequest(mutation = false) {
  const h = await headers();
  const host = h.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host))
    throw new Error("Only local requests are accepted.");
  const origin = h.get("origin");
  if (mutation && (!origin || new URL(origin).host !== host))
    throw new Error("Request origin could not be verified.");
  if (h.get("sec-fetch-site") === "cross-site")
    throw new Error("Cross-site requests are not accepted.");
}
