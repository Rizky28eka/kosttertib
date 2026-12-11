"use server";

import { redirect } from "next/navigation";
import { errMsg, run, str } from "@/lib/actions-util";
import { api } from "@/lib/session";

type Intent = {
  id: string;
  qrString: string | null;
  vaNumber: string | null;
  bank: string | null;
  expiresAt: Date;
};

/** Alamat halaman yang menampilkan kode QRIS atau nomor VA beserta batas waktunya. */
const shown = (i: Intent) =>
  `/payments?qris=${i.id}&kode=${encodeURIComponent(i.vaNumber ?? i.qrString ?? "")}` +
  `&until=${encodeURIComponent(i.expiresAt.toISOString())}` +
  (i.bank ? `&bank=${encodeURIComponent(i.bank)}` : "");

export async function createQris(fd: FormData) {
  const { trpc } = await api();
  let to: string;
  try {
    const intent = await trpc.payments.createQris({ invoiceId: str(fd, "invoiceId") });
    to = shown(intent);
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

export async function createVa(fd: FormData) {
  const { trpc } = await api();
  let to: string;
  try {
    const bank = str(fd, "bank") as "bca";
    to = shown(await trpc.payments.createVa({ invoiceId: str(fd, "invoiceId"), bank }));
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    to = `/payments?e=${encodeURIComponent(m)}`;
  }
  redirect(to);
}
