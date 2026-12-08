import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, db, makeWorld } from "../test/helpers";
import { notificationDeliveries } from "./db/schema";
import { consoleMailer } from "./mailer";
import { generateMonthlyInvoices } from "./services/invoicing";
import { deliverPending, simulatedPush, type PushPort } from "./services/notifications";

async function setup() {
  const w = await makeWorld();
  await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
  const t = callerFor(w.tenantUser);
  const mgr = callerFor(w.manager);
  return { w, t, mgr };
}
const types = async (c: ReturnType<typeof callerFor>) =>
  (await c.notifications.list()).items.map((n) => n.type);
const deliveries = (userId: string) =>
  db.select().from(notificationDeliveries).where(eq(notificationDeliveries.userId, userId));

describe("notifikasi", () => {
  it("tagihan terbit sekali saja, meski pembuatan diulang", async () => {
    const { w, t } = await setup();
    await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
    const { items, unread } = await t.notifications.list();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: "invoice", link: "/payments", readAt: null });
    expect(unread).toBe(1);
  });

  it("pembayaran memberi tahu pengelola, keputusan memberi tahu penghuni", async () => {
    const { t, mgr } = await setup();
    const inv = (await t.invoices.list())[0]!.invoice;
    const p = await mgr.payments.submit({ invoiceId: inv.id, amount: 1000, method: "cash" });
    expect(p.status).toBe("confirmed");
    expect(await types(t)).toContain("payment");
  });

  it("keluhan baru ke pengelola; perubahan status ke pelapor", async () => {
    const { w, t, mgr } = await setup();
    const ticket = await t.tickets.create({ title: "Keran bocor" });
    expect(await types(mgr)).toContain("ticket");
    await mgr.tickets.assign({ id: ticket.id, technicianId: w.technician.id });
    expect(await types(callerFor(w.technician))).toEqual(["ticket"]);
    await callerFor(w.technician).tickets.updateStatus({ id: ticket.id, status: "in_progress" });
    expect(await types(t)).toContain("ticket");
  });

  it("tandai terbaca hanya milik sendiri", async () => {
    const { w, t } = await setup();
    const [mine] = (await t.notifications.list()).items;
    await expect(
      callerFor(w.tenant2User).notifications.markRead({ id: mine!.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await t.notifications.markRead({ id: mine!.id });
    expect((await t.notifications.list()).unread).toBe(0);
    await callerFor(w.tenant2User).notifications.markAllRead();
    expect((await callerFor(w.tenant2User).notifications.list()).unread).toBe(0);
    await expect(callerFor(null).notifications.list()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("preferensi dihormati per jenis dan per kanal", async () => {
    const w = await makeWorld();
    const t = callerFor(w.tenantUser);
    await t.notifications.setPreference({
      type: "invoice",
      inApp: false,
      push: false,
      email: true,
    });
    await generateMonthlyInvoices(db, "2026-10", { orgId: w.orgId });
    expect((await t.notifications.list()).items).toHaveLength(0);
    expect((await deliveries(w.tenantUser.id)).map((d) => d.channel)).toEqual(["email"]);
    expect((await t.notifications.preferences()).find((p) => p.type === "invoice")).toMatchObject({
      inApp: false,
      email: true,
    });
  });

  it("push simulasi tercatat; kegagalan dicoba ulang tanpa menghilangkan notifikasi", async () => {
    // Basis data tes dipakai bersama: kosongkan antrean agar baris uji ini ikut terproses.
    await db.delete(notificationDeliveries);
    const { w, t } = await setup();
    const broken: PushPort = {
      enabled: true,
      send: async () => {
        throw new Error("jaringan");
      },
    };
    for (let i = 0; i < 4; i++) await deliverPending(db, { push: broken, mailer: consoleMailer });
    const [failed] = await deliveries(w.tenantUser.id);
    expect(failed).toMatchObject({ status: "failed", attempts: 3 });
    expect((await t.notifications.list()).items).toHaveLength(1);

    await db.delete(notificationDeliveries);
    const u = await setup();
    await deliverPending(db, { push: simulatedPush, mailer: consoleMailer });
    expect((await deliveries(u.w.tenantUser.id))[0]).toMatchObject({
      channel: "push",
      status: "sent",
    });
  });

  it("menghapus akun ikut menghapus notifikasi dan preferensinya", async () => {
    const { w } = await setup();
    const { eraseUserNotifications } = await import("./services/notifications");
    await eraseUserNotifications(db, w.tenantUser.id);
    expect((await callerFor(w.tenantUser).notifications.list()).items).toHaveLength(0);
  });
});
