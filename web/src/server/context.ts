import { getDb } from "./db/client";
import { authenticate } from "./services/auth";
import type { Context } from "./trpc/trpc";

export const ACCESS_COOKIE = "kt_access";
export const REFRESH_COOKIE = "kt_refresh";

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Token dari header Authorization (mobile) atau cookie (web). */
export function tokenFromHeaders(headers: Headers): string | null {
  const auth = headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  return parseCookies(headers.get("cookie"))[ACCESS_COOKIE] ?? null;
}

export async function createContext(headers: Headers): Promise<Context> {
  const db = getDb();
  const accessToken = tokenFromHeaders(headers);
  const user = accessToken ? await authenticate(db, accessToken) : null;
  return { db, user, accessToken };
}
