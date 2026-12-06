import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { REFRESH_COOKIE } from "@/server/context";
import { refreshSession } from "@/server/services/auth";
import { clearSessionCookies, setSessionCookies } from "@/lib/session";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const refresh = (await cookies()).get(REFRESH_COOKIE)?.value;
  try {
    if (!refresh) throw new Error("no refresh");
    await setSessionCookies(await refreshSession(getDb(), refresh));
    return NextResponse.redirect(new URL(safeNext, url));
  } catch {
    await clearSessionCookies();
    return NextResponse.redirect(new URL("/login", url));
  }
}
