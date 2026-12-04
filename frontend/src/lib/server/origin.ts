import "server-only";
import { headers } from "next/headers";
import { isSameOrigin } from "@/lib/auth-contract";
import { BackendError } from "@/lib/api-response";

export async function assertRequestOrigin(): Promise<void> {
  const requestHeaders = await headers();
  const expected = process.env.APP_ORIGIN ?? (process.env.NODE_ENV === "development" && requestHeaders.get("host") ? `http://${requestHeaders.get("host")}` : null);
  if (!isSameOrigin(requestHeaders.get("origin"), expected)) {
    throw new BackendError(403, "Yêu cầu không cùng nguồn gốc.");
  }
}
