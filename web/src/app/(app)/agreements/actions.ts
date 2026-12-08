"use server";
import { api } from "@/lib/session";
import { int, run, str } from "@/lib/actions-util";

const BACK = "/agreements";
const trpc = async () => (await api()).trpc;

export async function createAgreement(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).agreements.create({
      roomId: str(fd, "roomId"),
      tenantId: str(fd, "tenantId"),
      startDate: str(fd, "startDate"),
      endDate: str(fd, "endDate"),
      dueDay: int(fd, "dueDay") ?? 5,
      rent: int(fd, "rent"),
      electricity: int(fd, "electricity") ?? 0,
      water: int(fd, "water") ?? 0,
      internet: int(fd, "internet") ?? 0,
      deposit: int(fd, "deposit") ?? 0,
      autoRenew: fd.get("autoRenew") === "on",
      renewalNoticeDays: int(fd, "renewalNoticeDays") ?? 30,
    }),
  );
}
export async function cancelAgreement(fd: FormData) {
  await run(BACK, async () => (await trpc()).agreements.cancel({ id: str(fd, "id") }));
}
export async function signAgreement(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).agreements.sign({
      id: str(fd, "id"),
      documentHash: str(fd, "documentHash"),
      fullName: str(fd, "fullName"),
      password: String(fd.get("password") ?? ""),
    }),
  );
}
export async function stopRenewal(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).agreements.stopRenewal({ contractId: str(fd, "contractId") }),
  );
}
