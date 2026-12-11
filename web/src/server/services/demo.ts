import { eq } from "drizzle-orm";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { env } from "../env";
import { appRouter } from "../trpc/app";
import { createCallerFactory } from "../trpc/trpc";
import { createSession, registerOrganization, registerProspect } from "./auth";
import { generateMonthlyInvoices } from "./invoicing";
import { saveUpload } from "./files";
import { organizations, users } from "../db/schema";

const caller = createCallerFactory(appRouter);

export const DEMO_DOMAIN = "demo.kosttertib.test";
/** Peran yang bisa dicoba tanpa kata sandi di instalasi demo. */
export const DEMO_LOGINS = {
  owner: `pemilik@${DEMO_DOMAIN}`,
  manager: `pengelola@${DEMO_DOMAIN}`,
  technician: `teknisi@${DEMO_DOMAIN}`,
  tenant: `penghuni1@${DEMO_DOMAIN}`,
} as const;
export type DemoRole = keyof typeof DEMO_LOGINS;

/** Tiga bulan terakhir sampai bulan berjalan (WIB), supaya data demo tidak basi. */
function demoDates(now: Date) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const at = (back: number) => new Date(Date.UTC(y, m - 1 - back, 1));
  const ym = (d: Date) => d.toISOString().slice(0, 7);
  const first = at(2);
  const end = new Date(Date.UTC(first.getUTCFullYear() + 1, first.getUTCMonth(), 0));
  return {
    periods: [ym(at(2)), ym(at(1)), ym(at(0))],
    start: first.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/** Mengisi data demo fiktif ke basis data kosong. Tidak memeriksa apa pun; pemanggil yang menjaga. */
export async function seedDemo(db: Db, password: string, now = new Date()) {
  const { periods, start, end } = demoDates(now);
  const as = (u: {
    id: string;
    orgId: string;
    email: string;
    name: string;
    role: "owner" | "manager" | "technician" | "tenant" | "prospect";
  }) => caller({ db, user: u, accessToken: null });
  await registerOrganization(db, {
    orgName: "Kos Melati Demo",
    name: "Bu Ratna (Demo)",
    email: "pemilik@demo.kosttertib.test",
    password: password,
  });
  const [owner] = await db
    .select()
    .from(users)
    .where(eq(users.email, "pemilik@demo.kosttertib.test"));
  const ownerApi = as({
    id: owner!.id,
    orgId: owner!.orgId,
    email: owner!.email,
    name: owner!.name,
    role: "owner",
  });

  const mgrRow = await ownerApi.staff.create({
    name: "Pak Dedi (Demo)",
    email: "pengelola@demo.kosttertib.test",
    password: password,
    role: "manager",
  });
  const techRow = await ownerApi.staff.create({
    name: "Mas Joko Teknisi (Demo)",
    email: "teknisi@demo.kosttertib.test",
    password: password,
    role: "technician",
  });
  const mgr = as({
    id: mgrRow.id,
    orgId: owner!.orgId,
    email: mgrRow.email,
    name: mgrRow.name,
    role: "manager",
  });

  const prop = await ownerApi.properties.create({
    name: "Kos Melati",
    address: "Jl. Contoh No. 1, Kota Fiktif",
  });
  const rooms = [];
  for (const [number, type, price, facilities] of [
    ["101", "Standar", 900_000, ["Kasur", "Lemari", "Kamar mandi luar"]],
    ["102", "Standar", 900_000, ["Kasur", "Lemari", "Kamar mandi luar"]],
    ["201", "AC", 1_300_000, ["Kasur", "Lemari", "AC", "Kamar mandi dalam"]],
    ["202", "AC", 1_300_000, ["Kasur", "Lemari", "AC", "Kamar mandi dalam"]],
    ["203", "AC", 1_350_000, ["Kasur", "Lemari", "AC", "Kamar mandi dalam", "Balkon"]],
  ] as const) {
    rooms.push(
      await mgr.rooms.create({
        propertyId: prop.id,
        number,
        type,
        priceMonthly: price,
        facilities: [...facilities],
      }),
    );
  }
  await mgr.rooms.setStatus({ id: rooms[4]!.id, status: "maintenance" });

  const people = [
    {
      name: "Andi Fiktif",
      phone: "081200000001",
      email: "penghuni1@demo.kosttertib.test",
      room: rooms[0]!,
    },
    {
      name: "Sari Fiktif",
      phone: "081200000002",
      email: "penghuni2@demo.kosttertib.test",
      room: rooms[2]!,
    },
    { name: "Tono Fiktif", phone: "081200000003", email: undefined, room: rooms[3]! },
  ];
  const tenantApis: ReturnType<typeof as>[] = [];
  for (const p of people) {
    const t = await mgr.tenants.create({
      name: p.name,
      phone: p.phone,
      account: p.email ? { email: p.email, password: password } : undefined,
    });
    await mgr.contracts.create({
      roomId: p.room.id,
      tenantId: t.id,
      startDate: start,
      endDate: end,
      dueDay: 5,
      electricity: 150_000,
      water: 50_000,
      internet: 100_000,
      deposit: p.room.priceMonthly,
    });
    if (t.userId)
      tenantApis.push(
        as({ id: t.userId, orgId: owner!.orgId, email: p.email!, name: p.name, role: "tenant" }),
      );
  }

  for (const period of periods)
    await generateMonthlyInvoices(db, period, { orgId: owner!.orgId, actorId: owner!.id });

  // Penghuni 1 melunasi dua bulan pertama; bulan berjalan dibiarkan belum dibayar.
  const t1 = tenantApis[0]!;
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const t1User = await t1.auth.me();
  for (const inv of (await t1.invoices.list()).filter((i) => i.invoice.period !== periods[2])) {
    const proof = await saveUpload(db, t1User, png);
    const p = await t1.payments.submit({
      invoiceId: inv.invoice.id,
      amount: inv.invoice.total,
      proofFileId: proof.id,
    });
    await mgr.payments.review({ id: p.id, decision: "confirm" });
  }

  const t2 = await tenantApis[1]!.tickets.create({
    title: "AC tidak dingin",
    category: "electric",
    description: "AC kamar 201 hanya mengeluarkan angin.",
  });
  await tenantApis[0]!.tickets.create({ title: "Keran kamar mandi bocor", category: "water" });
  await mgr.tickets.assign({ id: t2.id, technicianId: techRow.id });

  await mgr.announcements.create({
    kind: "rule",
    title: "Jam malam",
    body: "Pintu pagar dikunci pukul 23.00. Tamu menginap lapor ke pengelola.",
    pinned: true,
  });
  await mgr.announcements.create({
    title: "Pembayaran sewa",
    body: "Sewa dibayar paling lambat tanggal 5 tiap bulan. Unggah bukti transfer di aplikasi.",
  });

  const [org] = await db.select().from(organizations).where(eq(organizations.id, owner!.orgId));
  await registerProspect(db, {
    orgSlug: org!.slug,
    name: "Calon Fiktif",
    email: "calon@demo.kosttertib.test",
    password: password,
  });
}

/** Hanya instalasi demo yang boleh masuk tanpa kata sandi atau dikosongkan. */
function assertDemo() {
  if (!env().DEMO_MODE) throw new Error("Mode demo tidak aktif");
}

/**
 * Masuk tanpa kata sandi sebagai akun demo yang tetap. Menolak bila DEMO_MODE mati, dan hanya
 * mengenal email di DEMO_LOGINS, sehingga tidak bisa dipakai untuk masuk sebagai orang lain.
 */
export async function demoLogin(db: Db, role: DemoRole, now = new Date()) {
  assertDemo();
  const email = DEMO_LOGINS[role];
  if (!email) throw new Error("Peran demo tidak dikenal");
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.active) throw new Error("Data demo belum ada; tunggu reset berikutnya");
  return createSession(db, user.id, now);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Mengosongkan SEMUA tabel aplikasi (skema public) dan unggahan, lalu mengisi ulang data demo.
 * Tidak ada cadangan; itu disengaja untuk instalasi demo. Antrean pg-boss dan riwayat migrasi
 * ada di skema lain dan tidak tersentuh. Hanya folder unggahan berberkas uuid yang dihapus.
 */
export async function resetDemo(db: Db, password: string, now = new Date()) {
  assertDemo();
  await db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public'`,
    );
    if (rows.length === 0) throw new Error("Tidak ada tabel; jalankan migrasi dulu");
    const list = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
    // Log audit dilindungi pemicu append-only. Hanya di sini, dalam satu transaksi, pemicu TRUNCATE
    // dimatikan lalu dinyalakan lagi; bila ada yang gagal, transaksi batal dan pemicu tetap menyala.
    await tx.execute(sql`ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_truncate`);
    await tx.execute(sql.raw(`TRUNCATE ${list} RESTART IDENTITY CASCADE`));
    await tx.execute(sql`ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_no_truncate`);
  });
  const dir = env().UPLOAD_DIR;
  try {
    for (const name of readdirSync(dir))
      if (UUID.test(name)) rmSync(join(dir, name), { recursive: true, force: true });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  await seedDemo(db, password, now);
}
