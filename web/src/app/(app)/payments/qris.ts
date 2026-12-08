"use server";

import { redirect } from "next/navigation";
import { errMsg, run, str } from "@/lib/actions-util";
import { api } from "@/lib/session";

export async function createQris(fd: FormData) {
  const { trpc } = await api();
  let to: string;
  try {
    const intent = await trpc.payments.createQris({ invoiceId: str(fd, "invoiceId") });
    to = `/payments?qris=${intent.id}&kode=${encodeURIComponent(intent.qrString)}`;
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    to = `/payments?e=${encodeURIComponent(m)}`;
  }
  redirect(to);
}

export async function simulateQris(fd: FormData) {
  const id = str(fd, "id");
  await run("/payments", async () => (await api()).trpc.payments.simulateQris({ id }));
}
