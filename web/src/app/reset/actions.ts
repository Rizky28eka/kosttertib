"use server";
import { redirect } from "next/navigation";
import { publicApi } from "@/lib/session";
import { errMsg, str } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function resetAction(_prev: string | null, fd: FormData): Promise<string | null> {
  if (!(await allowAuthAttempt("reset"))) return TOO_MANY;
  const next = String(fd.get("password") ?? "");
  if (next !== String(fd.get("confirm") ?? "")) return "Kedua kata sandi tidak sama";
  try {
    await publicApi().auth.resetPassword({ token: str(fd, "token"), next });
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    return m;
  }
  redirect("/login?ok=1");
}
