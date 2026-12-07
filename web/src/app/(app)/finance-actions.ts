"use server";
import { api } from "@/lib/session";
import { int, run, str } from "@/lib/actions-util";

export async function updateSettings(fd: FormData) {
  await run("/finance", async () =>
    (await api()).trpc.settings.update({
      lateFeePerDay: int(fd, "lateFeePerDay"),
      lateFeeCap: int(fd, "lateFeeCap"),
      electricityRate: int(fd, "electricityRate"),
      waterRate: int(fd, "waterRate"),
    }),
  );
}

export async function runLateFees() {
  await run("/finance", async () => (await api()).trpc.lateFees.run({}));
}

export async function requestAdjustment(fd: FormData) {
  await run("/finance", async () =>
    (await api()).trpc.adjustments.request({
      invoiceId: str(fd, "invoiceId"),
      kind: str(fd, "kind") as "waive_late_fee" | "discount",
      amount: int(fd, "amount") ?? 0,
      reason: str(fd, "reason"),
    }),
  );
}

export async function reviewAdjustment(fd: FormData) {
  await run("/finance", async () =>
    (await api()).trpc.adjustments.review({
      id: str(fd, "id"),
      decision: str(fd, "decision") as "approve" | "reject",
    }),
  );
}

export async function recordMeter(fd: FormData) {
  await run("/meters", async () =>
    (await api()).trpc.meters.record({
      roomId: str(fd, "roomId"),
      kind: str(fd, "kind") as "electricity" | "water",
      period: str(fd, "period"),
      reading: int(fd, "reading") ?? -1,
    }),
  );
}

export async function createExpense(fd: FormData) {
  const roomId = str(fd, "roomId");
  await run("/expenses", async () =>
    (await api()).trpc.expenses.create({
      propertyId: str(fd, "propertyId"),
      roomId: roomId || undefined,
      category: str(fd, "category"),
      amount: int(fd, "amount") ?? 0,
      spentOn: str(fd, "spentOn"),
      note: str(fd, "note"),
    }),
  );
}

export async function deleteExpense(fd: FormData) {
  await run("/expenses", async () => (await api()).trpc.expenses.delete({ id: str(fd, "id") }));
}
