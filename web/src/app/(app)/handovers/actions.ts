"use server";
import { api } from "@/lib/session";
import { int, run, str } from "@/lib/actions-util";

export async function saveHandover(fd: FormData) {
  const back = `/handovers?c=${encodeURIComponent(str(fd, "contractId"))}&t=${encodeURIComponent(str(fd, "type"))}`;
  await run(back, async () =>
    (await api()).trpc.handovers.save({
      contractId: str(fd, "contractId"),
      type: str(fd, "type") as "checkin" | "checkout",
      // Bentuk isinya divalidasi skema di server.
      items: JSON.parse(str(fd, "items") || "[]"),
      deductionAmount: int(fd, "deductionAmount") ?? 0,
    }),
  );
}

export async function confirmHandover(fd: FormData) {
  await run("/handovers", async () => (await api()).trpc.handovers.confirm({ id: str(fd, "id") }));
}

export async function overrideHandover(fd: FormData) {
  await run("/handovers", async () =>
    (await api()).trpc.handovers.override({ id: str(fd, "id"), reason: str(fd, "reason") }),
  );
}
