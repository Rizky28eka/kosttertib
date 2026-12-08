"use server";
import { redirect } from "next/navigation";
import { publicApi, setSessionCookies } from "@/lib/session";
import { getDb } from "@/server/db/client";
import { login } from "@/server/services/auth";
import { errMsg, str } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function joinAction(fd: FormData) {
  const orgSlug = str(fd, "orgSlug");
  if (!(await allowAuthAttempt("join"))) redirect(`/join?e=${encodeURIComponent(TOO_MANY)}`);
  try {
    const email = str(fd, "email").toLowerCase();
    const password = String(fd.get("password") ?? "");
    await publicApi().auth.register({ orgSlug, name: str(fd, "name"), email, password });
    const { tokens } = await login(getDb(), { email, password });
    await setSessionCookies(tokens);
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    redirect(`/join?kos=${encodeURIComponent(orgSlug)}&e=${encodeURIComponent(m)}`);
  }
  redirect("/bookings");
}
