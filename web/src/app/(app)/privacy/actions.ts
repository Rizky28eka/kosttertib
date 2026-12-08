"use server";
import { redirect } from "next/navigation";
import { api, clearSessionCookies } from "@/lib/session";
import { errMsg } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function eraseAction(fd: FormData) {
  if (!(await allowAuthAttempt("erase"))) redirect(`/privacy?e=${encodeURIComponent(TOO_MANY)}`);
  const { trpc } = await api();
  try {
    await trpc.privacy.erase({ password: String(fd.get("password") ?? "") });
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    redirect(`/privacy?e=${encodeURIComponent(m)}`);
  }
  await clearSessionCookies();
  redirect("/login");
}
