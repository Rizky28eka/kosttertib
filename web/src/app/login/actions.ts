"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailSchema } from "@kosttertib/shared";
import { getDb } from "@/server/db/client";
import { ACCESS_COOKIE } from "@/server/context";
import { login, logout } from "@/server/services/auth";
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
