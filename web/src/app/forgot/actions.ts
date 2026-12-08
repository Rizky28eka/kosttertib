"use server";
import { redirect } from "next/navigation";
import { emailSchema } from "@kosttertib/shared";
import { publicApi } from "@/lib/session";
import { str } from "@/lib/actions-util";
import { allowAuthAttempt, TOO_MANY } from "@/lib/limit";

export async function forgotAction(fd: FormData) {
  if (!(await allowAuthAttempt("forgot"))) redirect(`/forgot?e=${encodeURIComponent(TOO_MANY)}`);
  const email = emailSchema.safeParse(str(fd, "email"));
  if (!email.success) redirect(`/forgot?e=${encodeURIComponent("Email tidak valid")}`);
  await publicApi().auth.requestPasswordReset({ email: email.data });
  redirect("/forgot?sent=1");
}
