import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db/client";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/server/context";
import { authenticate, type TokenPair } from "@/server/services/auth";
import { appRouter } from "@/server/trpc/app";
import { createCallerFactory } from "@/server/trpc/trpc";
import type { Role } from "@kosttertib/shared";

const createCaller = createCallerFactory(appRouter);

export async function setSessionCookies(t: TokenPair) {
  const jar = await cookies();
  const base = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  jar.set(ACCESS_COOKIE, t.accessToken, { ...base, expires: t.accessExpiresAt });
  jar.set(REFRESH_COOKIE, t.refreshToken, { ...base, expires: t.refreshExpiresAt });
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

/** Pengguna saat ini, atau null. Bila token akses habis tetapi refresh masih ada, arahkan memutar token. */
export async function currentUser() {
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  const db = getDb();
  const user = access ? await authenticate(db, access) : null;
  if (user) return { user, access: access! };
  if (jar.get(REFRESH_COOKIE)?.value) {
    const h = await headers();
    const path = h.get("x-pathname") ?? "/dashboard";
    redirect(`/auth/refresh?next=${encodeURIComponent(path)}`);
  }
  return null;
}

export async function requireUser(roles?: Role[]) {
  const s = await currentUser();
  if (!s) redirect("/login");
  if (roles && !roles.includes(s.user.role)) redirect("/dashboard");
  return s;
}

/** Pemanggil tRPC di server dengan identitas pengguna yang sedang masuk. */
export async function api(roles?: Role[]) {
  const { user, access } = await requireUser(roles);
  return { user, trpc: createCaller({ db: getDb(), user, accessToken: access }) };
}

export function publicApi() {
  return createCaller({ db: getDb(), user: null, accessToken: null });
}
