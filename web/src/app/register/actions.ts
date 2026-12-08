"use server";
import { redirect } from "next/navigation";
import { publicApi, setSessionCookies } from "@/lib/session";
import { getDb } from "@/server/db/client";
import { login } from "@/server/services/auth";
import { errMsg, str } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function registerAction(fd: FormData) {
  if (!(await allowAuthAttempt("register")))
    redirect(`/register?e=${encodeURIComponent(TOO_MANY)}`);
  try {
    const email = str(fd, "email");
    const password = String(fd.get("password") ?? "");
    await publicApi().auth.registerOrganization({
      orgName: str(fd, "orgName"),
      name: str(fd, "name"),
      email,
      password,
    });
    const { tokens } = await login(getDb(), { email: email.toLowerCase(), password });
    await setSessionCookies(tokens);
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    redirect(`/register?e=${encodeURIComponent(m)}`);
  }
  redirect("/dashboard");
}
