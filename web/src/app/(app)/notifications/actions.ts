"use server";

import type { NotificationType } from "@kosttertib/shared";
import { run, str } from "@/lib/actions-util";
import { api } from "@/lib/session";

const BACK = "/notifications";

export async function markRead(fd: FormData) {
  const id = str(fd, "id");
  await run(BACK, async () => (await api()).trpc.notifications.markRead({ id }));
}
export async function markAllRead() {
  await run(BACK, async () => (await api()).trpc.notifications.markAllRead());
}
export async function setPreference(fd: FormData) {
  await run(BACK, async () =>
    (await api()).trpc.notifications.setPreference({
      type: str(fd, "type") as NotificationType,
      inApp: fd.has("inApp"),
      push: fd.has("push"),
      email: fd.has("email"),
    }),
  );
}
