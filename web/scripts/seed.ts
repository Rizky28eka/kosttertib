import { loadDotenv } from "./_env";
loadDotenv();
const { env } = await import("../src/server/env");
const { createDb } = await import("../src/server/db/client");
const { appRouter } = await import("../src/server/trpc/app");
const { createCallerFactory } = await import("../src/server/trpc/trpc");
const { registerOrganization, registerProspect } = await import("../src/server/services/auth");
const { generateMonthlyInvoices } = await import("../src/server/services/invoicing");
const { saveUpload } = await import("../src/server/services/files");
const { organizations, users } = await import("../src/server/db/schema");
const { eq } = await import("drizzle-orm");

// Data fiktif untuk pengembangan lokal. Kata sandi demo bukan rahasia dan hanya untuk basis data lokal.
if (env().NODE_ENV === "production") throw new Error("Seed ditolak di produksi.");
const PASSWORD = process.env.SEED_PASSWORD ?? "demo12345";
const { db, pool } = createDb(env().DATABASE_URL);
const caller = createCallerFactory(appRouter);

const exists = await db
  .select()
  .from(users)
  .where(eq(users.email, "pemilik@demo.kosttertib.test"))
  .limit(1);
if (exists.length) {
  console.log(
    "Data demo sudah ada; seed dilewati. Jalankan `pnpm --filter @kosttertib/web db:down && db:migrate` untuk mengulang.",
  );
  await pool.end();
  process.exit(0);
}

await registerOrganization(db, {
  orgName: "Kos Melati Demo",
  name: "Bu Ratna (Demo)",
  email: "pemilik@demo.kosttertib.test",
  password: PASSWORD,
});
const [owner] = await db
  .select()
  .from(users)
  .where(eq(users.email, "pemilik@demo.kosttertib.test"));
const as = (u: {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: "owner" | "manager" | "technician" | "tenant" | "prospect";
}) => caller({ db, user: u, accessToken: null });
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
  password: PASSWORD,
  role: "manager",
});
const techRow = await ownerApi.staff.create({
  name: "Mas Joko Teknisi (Demo)",
  email: "teknisi@demo.kosttertib.test",
  password: PASSWORD,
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
    account: p.email ? { email: p.email, password: PASSWORD } : undefined,
  });
  await mgr.contracts.create({
    roomId: p.room.id,
    tenantId: t.id,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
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

for (const period of ["2026-10", "2026-11", "2026-12"])
  await generateMonthlyInvoices(db, period, { orgId: owner!.orgId, actorId: owner!.id });

// Penghuni 1 melunasi tagihan Oktober dan November; Desember dibiarkan belum dibayar.
const t1 = tenantApis[0]!;
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const t1User = await t1.auth.me();
for (const inv of (await t1.invoices.list()).filter((i) => i.invoice.period !== "2026-12")) {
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
  password: PASSWORD,
});

console.log("Seed selesai. Akun demo (kata sandi dari SEED_PASSWORD atau bawaan demo):");
console.log("  pemilik@, pengelola@, teknisi@, penghuni1@, penghuni2@, calon@demo.kosttertib.test");
await pool.end();
