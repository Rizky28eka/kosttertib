import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { REFRESH_COOKIE } from "@/server/context";
import { refreshSession } from "@/server/services/auth";
import { safePath } from "@/server/lib-http";
import { clearSessionCookies, setSessionCookies } from "@/lib/session";

export async function GET(req: Request) {
  const next = safePath(new URL(req.url).searchParams.get("next"));
  const refresh = (await cookies()).get(REFRESH_COOKIE)?.value;
  try {
    if (!refresh) throw new Error("no refresh");
    await setSessionCookies(await refreshSession(getDb(), refresh));
    return redirectTo(next);
  } catch {
    await clearSessionCookies();
    return redirectTo("/login");
  }
}

// Alamat relatif: di balik proxy, req.url menunjuk alamat internal server.
const redirectTo = (path: string) =>
  new NextResponse(null, { status: 307, headers: { location: path } });
