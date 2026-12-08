import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, countAudit, db, makeUser, makeWorld } from "../test/helpers";
import { schema } from "./db/client";
import { expireBookings } from "./services/bookings";

const HOUR = 3_600_000;
const contract = {
  startDate: "2026-02-01",
  endDate: "2027-01-31",
  dueDay: 5,
  deposit: 300_000,
};

async function setup() {
  const w = await makeWorld(); // room3 kosong
  await callerFor(w.owner).settings.update({ bookingDp: 200_000, bookingHoldHours: 24 });
  const prospect = callerFor(w.prospect);
  const mgr = callerFor(w.manager);
  const other = await makeUser(w.orgId, "prospect");
  return { w, mgr, prospect, other: callerFor(other), otherUser: other };
}

describe("pemesanan kamar dengan uang muka (T2b.7)", () => {
  it("pesan, konfirmasi DP, lalu jadi kontrak; calon menjadi penghuni", async () => {
    const { w, mgr, prospect } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    expect(b).toMatchObject({ status: "pending_dp", dpAmount: 200_000 });
    expect(b.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * HOUR);
    await expect(mgr.bookings.convert({ id: b.id, ...contract })).rejects.toMatchObject({
      code: "CONFLICT",
    }); // DP belum diterima
    await mgr.bookings.confirmDp({ id: b.id });
    const c = await mgr.bookings.convert({ id: b.id, ...contract });
    expect(c).toMatchObject({ roomId: w.room3.id, status: "active" });
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, w.prospect.id));
    expect(u!.role).toBe("tenant");
    const rooms = await mgr.rooms.list();
    expect(rooms.find((r) => r.id === w.room3.id)!.status).toBe("occupied");
    expect(await countAudit(w.orgId, "booking.convert")).toBe(1);
  });

  it("dua calon berebut satu kamar: tepat satu yang berhasil", async () => {
    const { w, prospect, other } = await setup();
    const results = await Promise.allSettled([
      prospect.bookings.create({ roomId: w.room3.id }),
      other.bookings.create({ roomId: w.room3.id }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toMatchObject({ code: "CONFLICT" });
  });

  it("satu calon hanya memegang satu pemesanan, dan kamar terisi tidak bisa dipesan", async () => {
    const { w, prospect } = await setup();
    await expect(prospect.bookings.create({ roomId: w.room1.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await prospect.bookings.create({ roomId: w.room3.id });
    const extra = await callerFor(w.manager).rooms.create({
      propertyId: w.property.id,
      number: "104",
      priceMonthly: 1,
    });
    await expect(prospect.bookings.create({ roomId: extra!.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("kamar yang dipesan tidak bisa dikontrakkan orang lain atau ditandai perbaikan", async () => {
    const { w, mgr, prospect } = await setup();
    await prospect.bookings.create({ roomId: w.room3.id });
    const tenant = await mgr.tenants.create({ name: "Orang Lain" });
    await expect(
      mgr.contracts.create({ roomId: w.room3.id, tenantId: tenant!.id, ...contract }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      mgr.rooms.setStatus({ id: w.room3.id, status: "maintenance" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("DP terlambat: kedaluwarsa, kamar terlepas, dan tidak bisa dikonfirmasi lagi", async () => {
    const { w, mgr, prospect, other } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    expect(await expireBookings(db, new Date(Date.now() + 23 * HOUR), w.orgId)).toBe(0);
    expect(await expireBookings(db, new Date(Date.now() + 25 * HOUR), w.orgId)).toBe(1);
    await expect(mgr.bookings.confirmDp({ id: b.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(other.bookings.create({ roomId: w.room3.id })).resolves.toBeTruthy();
  });

  it("pemesanan basi tidak menghalangi walau job belum jalan", async () => {
    const { w, prospect, other } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    await db
      .update(schema.roomBookings)
      .set({ expiresAt: new Date(Date.now() - HOUR) })
      .where(eq(schema.roomBookings.id, b.id));
    await expect(other.bookings.create({ roomId: w.room3.id })).resolves.toBeTruthy();
  });

  it("calon hanya melihat dan membatalkan miliknya; organisasi lain tidak melihat apa pun", async () => {
    const { w, mgr, prospect, other } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    expect(await other.bookings.list()).toEqual([]);
    expect((await prospect.bookings.list()).map((x) => x.id)).toEqual([b.id]);
    expect((await mgr.bookings.list()).map((x) => x.id)).toEqual([b.id]);
    await expect(other.bookings.cancel({ id: b.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const foreign = await makeWorld();
    expect(await callerFor(foreign.manager).bookings.list()).toEqual([]);
    await expect(callerFor(foreign.manager).bookings.confirmDp({ id: b.id })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    await prospect.bookings.cancel({ id: b.id });
    await expect(other.bookings.create({ roomId: w.room3.id })).resolves.toBeTruthy();
  });

  it("daftar tunggu: sekali per properti, terlihat pengelola, bisa dibatalkan", async () => {
    const { w, mgr, prospect, other } = await setup();
    const entry = await prospect.bookings.joinWaitlist({ propertyId: w.property.id });
    await expect(
      prospect.bookings.joinWaitlist({ propertyId: w.property.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await mgr.bookings.waitlist()).toHaveLength(1);
    expect(await other.bookings.waitlist()).toEqual([]);
    await expect(other.bookings.leaveWaitlist({ id: entry.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await prospect.bookings.leaveWaitlist({ id: entry.id });
    expect(await mgr.bookings.waitlist()).toEqual([]);
  });
});

describe("uang muka saat batal (keputusan pemilik)", () => {
  it("calon membatalkan setelah membayar: hangus", async () => {
    const { w, mgr, prospect } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    await mgr.bookings.confirmDp({ id: b.id });
    expect(await prospect.bookings.cancel({ id: b.id })).toMatchObject({ dpOutcome: "forfeited" });
  });

  it("pengelola membatalkan setelah dibayar: wajib dikembalikan", async () => {
    const { w, mgr, prospect } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    await mgr.bookings.confirmDp({ id: b.id });
    expect(await mgr.bookings.cancel({ id: b.id })).toMatchObject({ dpOutcome: "refund_due" });
  });

  it("batal sebelum membayar: tidak ada uang yang dipersoalkan", async () => {
    const { w, prospect } = await setup();
    const b = await prospect.bookings.create({ roomId: w.room3.id });
    expect(await prospect.bookings.cancel({ id: b.id })).toMatchObject({ dpOutcome: null });
  });
});

describe("antrean berprioritas dan konversi menjadi pemesanan", () => {
  async function queue() {
    const s = await setup();
    const first = await s.prospect.bookings.joinWaitlist({ propertyId: s.w.property.id });
    const second = await s.other.bookings.joinWaitlist({ propertyId: s.w.property.id });
    return { ...s, first, second };
  }

  it("urut menurut prioritas lalu waktu daftar; calon melihat posisinya sendiri", async () => {
    const { mgr, prospect, other, first, second } = await queue();
    expect((await mgr.bookings.waitlist()).map((e) => e.id)).toEqual([first.id, second.id]);
    await mgr.bookings.setPriority({ id: second.id, priority: 1 });
    const list = await mgr.bookings.waitlist();
    expect(list.map((e) => [e.id, e.position])).toEqual([
      [second.id, 1],
      [first.id, 2],
    ]);
    expect((await prospect.bookings.waitlist())[0]!.position).toBe(2);
    expect((await other.bookings.waitlist())[0]!.position).toBe(1);
    await expect(
      prospect.bookings.setPriority({ id: first.id, priority: 1 }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("antrean menjadi pemesanan dengan tenggat dan uang muka, lalu keluar dari antrean", async () => {
    const { w, mgr, prospect, first } = await queue();
    const b = await mgr.bookings.offer({ entryId: first.id, roomId: w.room3.id });
    expect(b).toMatchObject({
      applicantId: w.prospect.id,
      roomId: w.room3.id,
      status: "pending_dp",
      dpAmount: 200_000,
    });
    expect((await prospect.bookings.list()).map((x) => x.id)).toEqual([b.id]);
    expect(await mgr.bookings.waitlist()).toHaveLength(1);
    expect(await countAudit(w.orgId, "booking.offer")).toBe(1);
  });

  it("kamar tak tersedia, properti lain, atau organisasi lain ditolak tanpa mengubah antrean", async () => {
    const { w, mgr, first } = await queue();
    await expect(
      mgr.bookings.offer({ entryId: first.id, roomId: w.room1.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const foreign = await makeWorld();
    await expect(
      mgr.bookings.offer({ entryId: first.id, roomId: foreign.room3.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      callerFor(foreign.manager).bookings.setPriority({ id: first.id, priority: 1 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await mgr.bookings.waitlist()).toHaveLength(2);
  });
});
