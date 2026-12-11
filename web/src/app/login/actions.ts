"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailSchema } from "@kosttertib/shared";
import { getDb } from "@/server/db/client";
import { ACCESS_COOKIE } from "@/server/context";
import { login, logout, socialSignIn } from "@/server/services/auth";
import { getSocialVerifier } from "@/server/integrations/social";
import { DEMO_LOGINS, demoLogin, type DemoRole } from "@/server/services/demo";
import { clearSessionCookies, setSessionCookies } from "@/lib/session";
import { errMsg, str } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function loginAction(fd: FormData) {
  if (!(await allowAuthAttempt("login"))) redirect(`/login?e=${encodeURIComponent(TOO_MANY)}`);
  try {
    const email = emailSchema.parse(str(fd, "email"));
    const { tokens } = await login(getDb(), { email, password: String(fd.get("password") ?? "") });
    await setSessionCookies(tokens);
  } catch (e) {
    redirect(`/login?e=${encodeURIComponent(errMsg(e) ?? "Email atau kata sandi salah")}`);
  }
  redirect("/dashboard");
}

export async function logoutAction() {
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (access) await logout(getDb(), access);
  await clearSessionCookies();
  redirect("/login");
}

/** Instalasi demo saja: masuk sebagai akun demo yang tetap, tanpa kata sandi. */
export async function demoLoginAction(fd: FormData) {
  if (!(await allowAuthAttempt("login"))) redirect(`/login?e=${encodeURIComponent(TOO_MANY)}`);
  const role = str(fd, "role");
  try {
    if (!Object.hasOwn(DEMO_LOGINS, role)) throw new Error("Peran demo tidak dikenal");
    await setSessionCookies(await demoLogin(getDb(), role as DemoRole));
  } catch (e) {
    redirect(`/login?e=${encodeURIComponent(errMsg(e) ?? "Mode demo tidak tersedia")}`);
  }
  redirect("/dashboard");
}

/**
 * Masuk dengan Google dari web. Hanya ID token yang dipercaya setelah diverifikasi server; kebijakan
 * peran (staf ditolak) dan penautan akun ada di socialSignIn dan sama dengan mobile.
 */
export async function googleLoginAction(input: {
  idToken: string;
  nonce: string;
  orgSlug?: string;
}): Promise<{ error: string } | void> {
  if (!(await allowAuthAttempt("login"))) return { error: TOO_MANY };
  try {
    const { tokens } = await socialSignIn(getDb(), getSocialVerifier(), {
      provider: "google",
      idToken: String(input?.idToken ?? ""),
      nonce: String(input?.nonce ?? ""),
      orgSlug: input?.orgSlug ? String(input.orgSlug).trim().toLowerCase() : undefined,
    });
    await setSessionCookies(tokens);
  } catch (e) {
    return { error: errMsg(e) ?? "Masuk dengan Google gagal. Coba lagi." };
  }
  redirect("/dashboard");
}
