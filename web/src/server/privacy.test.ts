import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { callerFor, db, makeWorld } from "../test/helpers";
import { schema } from "./db/client";
import { generateMonthlyInvoices } from "./services/invoicing";
import { saveUpload } from "./services/files";
import { eraseAccount, exportMyData } from "./services/privacy";
import { login } from "./services/auth";

const PASSWORD = "rahasia123";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

const requests = (userId: string) =>
  db.select().from(schema.privacyRequests).where(eq(schema.privacyRequests.userId, userId));

describe("ekspor data pribadi (T2d.10)", () => {
  it("memuat data sendiri saja, tanpa rahasia, dan dicatat", async () => {
    const w = await makeWorld();
    await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
    await callerFor(w.tenantUser).tickets.create({ title: "Keran bocor" });
    await callerFor(w.tenant2User).tickets.create({ title: "Rahasia tetangga" });
    const data = await exportMyData(db, w.tenantUser, PASSWORD);
    const raw = JSON.stringify(data);
    expect(data.profil.email).toBe(w.tenantUser.email);
    expect(data.kontrak).toHaveLength(1);
    expect(data.tagihan).toHaveLength(1);
    expect(data.tiket.map((t) => t.title)).toEqual(["Keran bocor"]);
    expect(raw).not.toMatch(/Rahasia tetangga|Penghuni Dua|passwordHash|scrypt|accessHash/);
    expect(await requests(w.tenantUser.id)).toMatchObject([
      { type: "export", status: "completed" },
    ]);
  });

  it("kata sandi salah ditolak dan tidak menghasilkan data", async () => {
    const w = await makeWorld();
    await expect(exportMyData(db, w.tenantUser, "salah-salah-1")).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("penghapusan akun (T2d.10)", () => {
  it("ditolak selama masih ada kontrak aktif atau tagihan belum lunas, dan dicatat", async () => {
    const w = await makeWorld();
    await expect(eraseAccount(db, w.tenantUser, PASSWORD)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect(await requests(w.tenantUser.id)).toMatchObject([
      { type: "erasure", status: "rejected" },
    ]);
    await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
    await callerFor(w.manager).contracts.end({ id: w.contract.id, depositOutcome: "returned" });
    await expect(eraseAccount(db, w.tenantUser, PASSWORD)).rejects.toThrow(/tagihan/i);
  });

  it("pemilik satu-satunya dengan kontrak aktif tidak bisa menghapus akun", async () => {
    const w = await makeWorld();
    await expect(eraseAccount(db, w.owner, PASSWORD)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("data pribadi dianonimkan, sesi dan foto keluhan hilang, catatan keuangan utuh", async () => {
    const w = await makeWorld();
    await generateMonthlyInvoices(db, "2026-03", { orgId: w.orgId });
    const photo = (await saveUpload(db, w.tenantUser, PNG)).id;
    await callerFor(w.tenantUser).tickets.create({ title: "Keran", photoFileId: photo });
    const [file] = await db.select().from(schema.files).where(eq(schema.files.id, photo));
    await login(db, { email: w.tenantUser.email, password: PASSWORD });
    await callerFor(w.manager).contracts.end({ id: w.contract.id, depositOutcome: "returned" });
    const invoices = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.contractId, w.contract.id));
    for (const i of invoices)
      await db.update(schema.invoices).set({ status: "paid" }).where(eq(schema.invoices.id, i.id));

    await eraseAccount(db, w.tenantUser, PASSWORD);

    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, w.tenantUser.id));
    expect(u).toMatchObject({ active: false, name: "Pengguna dihapus" });
    expect(u!.email).toMatch(/@dihapus\.invalid$/);
    const [t] = await db.select().from(schema.tenants).where(eq(schema.tenants.id, w.tenant.id));
    expect(t).toMatchObject({ name: "Pengguna dihapus", phone: "" });
    expect(
      await db.select().from(schema.sessions).where(eq(schema.sessions.userId, u!.id)),
    ).toEqual([]);
    expect(existsSync(file!.path)).toBe(false);
    expect(await db.select().from(schema.files).where(eq(schema.files.id, photo))).toEqual([]);
    expect(
      await db.select().from(schema.invoices).where(eq(schema.invoices.contractId, w.contract.id)),
    ).toHaveLength(invoices.length);
    await expect(
      login(db, { email: w.tenantUser.email, password: PASSWORD }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect((await requests(u!.id)).map((r) => r.status)).toContain("completed");
  });

  it("pemilik organisasi melihat catatan permintaan organisasinya saja", async () => {
    const a = await makeWorld();
    const b = await makeWorld();
    await exportMyData(db, a.tenantUser, PASSWORD);
    expect(await callerFor(a.owner).privacy.requests()).toHaveLength(1);
    expect(await callerFor(b.owner).privacy.requests()).toEqual([]);
    await expect(callerFor(a.manager).privacy.requests()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
