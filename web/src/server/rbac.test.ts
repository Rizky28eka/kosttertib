import { describe, expect, it, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { ACTIONS, PERMISSIONS, ROLES, type Action, type Role } from "@kosttertib/shared";
import { callerFor, makeWorld, uid } from "../test/helpers";

type W = Awaited<ReturnType<typeof makeWorld>>;
type Caller = ReturnType<typeof callerFor>;

/** Satu pemanggilan tak merusak untuk tiap aksi pada matriks. */
const CALLS: Record<Action, (c: Caller, w: W) => Promise<unknown>> = {
  "room.list": (c) => c.rooms.list(),
  "room.manage": (c, w) =>
    c.rooms.create({ propertyId: w.property.id, number: `R${uid()}`, priceMonthly: 1 }),
  "property.manage": (c) => c.properties.create({ name: `Kos ${uid()}` }),
  "tenant.list": (c) => c.tenants.list(),
  "tenant.manage": (c) => c.tenants.create({ name: "Penghuni Baru" }),
  "contract.list": (c) => c.contracts.list(),
  "contract.manage": (c) => c.contracts.end({ id: randomUUID(), depositOutcome: "returned" }),
  "invoice.list": (c) => c.invoices.list(),
  "invoice.generate": (c) => c.invoices.generate({ period: "2031-01" }),
  "payment.list": (c) => c.payments.list(),
  "payment.submit": (c) =>
    c.payments.submit({ invoiceId: randomUUID(), amount: 1000, method: "cash" }),
  "payment.review": (c) => c.payments.review({ id: randomUUID(), decision: "confirm" }),
  "ticket.list": (c) => c.tickets.list(),
  "ticket.create": (c) => c.tickets.create({ title: "Keran bocor" }),
  "ticket.assign": (c) => c.tickets.assign({ id: randomUUID(), technicianId: randomUUID() }),
  "ticket.updateStatus": (c) => c.tickets.updateStatus({ id: randomUUID(), status: "in_progress" }),
  "announcement.list": (c) => c.announcements.list(),
  "announcement.manage": (c) => c.announcements.create({ title: "Info", body: "Isi" }),
  "staff.manage": (c) => c.staff.list(),
  "audit.read": (c) => c.audit.list(),
  "settings.manage": (c) => c.settings.get(),
  "adjustment.request": (c) =>
    c.adjustments.request({
      invoiceId: randomUUID(),
      kind: "discount",
      amount: 1000,
      reason: "alasan uji",
    }),
  "adjustment.review": (c) => c.adjustments.review({ id: randomUUID(), decision: "approve" }),
  "meter.manage": (c) => c.meters.list(),
  "expense.manage": (c) => c.expenses.list(),
  "report.read": (c) => c.reports.profitByRoom({ period: "2026-03" }),
  "handover.list": (c) => c.handovers.list(),
  "handover.manage": (c) =>
    c.handovers.save({
      contractId: randomUUID(),
      type: "checkin",
      items: [{ name: "Kasur", condition: "good" }],
    }),
  "handover.confirm": (c) => c.handovers.confirm({ id: randomUUID() }),
  "booking.list": (c) => c.bookings.list(),
  "booking.request": (c) => c.bookings.create({ roomId: randomUUID() }),
  "booking.manage": (c) => c.bookings.confirmDp({ id: randomUUID() }),
  "handover.override": (c) =>
    c.handovers.override({ id: randomUUID(), reason: "Alasan untuk uji izin" }),
  "agreement.list": (c) => c.agreements.list(),
  "listing.manage": (c) => c.listing.settings(),
  "agreement.manage": (c) => c.agreements.cancel({ id: randomUUID() }),
  "agreement.sign": (c) =>
    c.agreements.sign({
      id: randomUUID(),
      documentHash: "a".repeat(64),
      fullName: "Nama Uji",
      password: "rahasia123",
    }),
};

const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => "OK",
    (e: { code?: string }) => e.code ?? "ERR",
  );

describe("matriks izin: satu tes per sel (T1.3)", () => {
  let w: W;
  let users: Record<Role, Caller>;
  beforeAll(async () => {
    w = await makeWorld();
    users = {
      owner: callerFor(w.owner),
      manager: callerFor(w.manager),
      technician: callerFor(w.technician),
      tenant: callerFor(w.tenantUser),
      prospect: callerFor(w.prospect),
    };
  });

  for (const action of ACTIONS) {
    for (const role of ROLES) {
      const scope = PERMISSIONS[action][role];
      it(`${action} x ${role}: ${scope}`, async () => {
        const code = await codeOf(CALLS[action](users[role], w));
        if (scope === "deny") expect(code).toBe("FORBIDDEN");
        else expect(["FORBIDDEN", "UNAUTHORIZED"]).not.toContain(code);
      });
    }
  }

  for (const action of ACTIONS) {
    it(`${action}: tanpa masuk ditolak UNAUTHORIZED`, async () => {
      expect(await codeOf(CALLS[action](callerFor(null), w))).toBe("UNAUTHORIZED");
    });
  }
});
