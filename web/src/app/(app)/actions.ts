"use server";
import { redirect } from "next/navigation";
import { api } from "@/lib/session";
import { run, int, str } from "@/lib/actions-util";
import { saveUpload } from "@/server/services/files";
import { getDb } from "@/server/db/client";

const uuid = (fd: FormData, k: string) => str(fd, k);

export async function createProperty(fd: FormData) {
  await run("/rooms", async () =>
    (await api()).trpc.properties.create({ name: str(fd, "name"), address: str(fd, "address") }),
  );
}

export async function createRoom(fd: FormData) {
  await run("/rooms", async () =>
    (await api()).trpc.rooms.create({
      propertyId: uuid(fd, "propertyId"),
      number: str(fd, "number"),
      type: str(fd, "type") || "Standar",
      priceMonthly: int(fd, "priceMonthly") ?? 0,
      facilities: str(fd, "facilities")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    }),
  );
}

export async function setRoomStatus(fd: FormData) {
  await run("/rooms", async () =>
    (await api()).trpc.rooms.setStatus({
      id: uuid(fd, "id"),
      status: str(fd, "status") as "available" | "maintenance",
    }),
  );
}

export async function createTenant(fd: FormData) {
  const email = str(fd, "email");
  await run("/tenants", async () =>
    (await api()).trpc.tenants.create({
      name: str(fd, "name"),
      phone: str(fd, "phone"),
      account: email ? { email, password: String(fd.get("password") ?? "") } : undefined,
    }),
  );
}

export async function createContract(fd: FormData) {
  await run("/contracts", async () =>
    (await api()).trpc.contracts.create({
      roomId: uuid(fd, "roomId"),
      tenantId: uuid(fd, "tenantId"),
      startDate: str(fd, "startDate"),
      endDate: str(fd, "endDate"),
      dueDay: int(fd, "dueDay") ?? 5,
      rent: int(fd, "rent"),
      electricity: int(fd, "electricity") ?? 0,
      water: int(fd, "water") ?? 0,
      internet: int(fd, "internet") ?? 0,
      deposit: int(fd, "deposit") ?? 0,
    }),
  );
}

export async function endContract(fd: FormData) {
  await run("/contracts", async () =>
    (await api()).trpc.contracts.end({
      id: uuid(fd, "id"),
      depositOutcome: str(fd, "depositOutcome") as "returned" | "forfeited",
    }),
  );
}

export async function generateInvoices(fd: FormData) {
  await run("/invoices", async () =>
    (await api()).trpc.invoices.generate({ period: str(fd, "period") }),
  );
}

export async function submitPayment(fd: FormData) {
  await run("/payments", async () => {
    const { user, trpc } = await api();
    const file = fd.get("proof");
    let proofFileId: string | undefined;
    if (file instanceof File && file.size > 0) {
      proofFileId = (await saveUpload(getDb(), user, new Uint8Array(await file.arrayBuffer()))).id;
    }
    return trpc.payments.submit({
      invoiceId: uuid(fd, "invoiceId"),
      amount: int(fd, "amount") ?? 0,
      method: (str(fd, "method") || "transfer") as "transfer" | "cash",
      proofFileId,
      note: str(fd, "note"),
    });
  });
}

export async function reviewPayment(fd: FormData) {
  await run("/payments", async () =>
    (await api()).trpc.payments.review({
      id: uuid(fd, "id"),
      decision: str(fd, "decision") as "confirm" | "reject",
      note: str(fd, "note"),
    }),
  );
}

export async function createTicket(fd: FormData) {
  await run("/tickets", async () => {
    const { user, trpc } = await api();
    const file = fd.get("photo");
    let photoFileId: string | undefined;
    if (file instanceof File && file.size > 0) {
      photoFileId = (await saveUpload(getDb(), user, new Uint8Array(await file.arrayBuffer()))).id;
    }
    return trpc.tickets.create({
      title: str(fd, "title"),
      description: str(fd, "description"),
      category: (str(fd, "category") || "other") as "other",
      roomId: str(fd, "roomId") || undefined,
      photoFileId,
    });
  });
}

export async function assignTicket(fd: FormData) {
  await run("/tickets", async () =>
    (await api()).trpc.tickets.assign({
      id: uuid(fd, "id"),
      technicianId: uuid(fd, "technicianId"),
    }),
  );
}

export async function setTicketStatus(fd: FormData) {
  await run("/tickets", async () =>
    (await api()).trpc.tickets.updateStatus({
      id: uuid(fd, "id"),
      status: str(fd, "status") as "in_progress" | "done" | "open",
    }),
  );
}

export async function createAnnouncement(fd: FormData) {
  await run("/announcements", async () =>
    (await api()).trpc.announcements.create({
      kind: str(fd, "kind") as "announcement" | "rule",
      title: str(fd, "title"),
      body: str(fd, "body"),
      pinned: fd.get("pinned") === "on",
    }),
  );
}

export async function deleteAnnouncement(fd: FormData) {
  await run("/announcements", async () =>
    (await api()).trpc.announcements.delete({ id: uuid(fd, "id") }),
  );
}

export async function createStaff(fd: FormData) {
  await run("/staff", async () =>
    (await api()).trpc.staff.create({
      name: str(fd, "name"),
      email: str(fd, "email"),
      password: String(fd.get("password") ?? ""),
      role: str(fd, "role") as "manager" | "technician",
    }),
  );
}

export async function deactivateStaff(fd: FormData) {
  await run("/staff", async () => (await api()).trpc.staff.deactivate({ id: uuid(fd, "id") }));
}

export async function goHome() {
  redirect("/dashboard");
}
