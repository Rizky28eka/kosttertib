import { eq } from "drizzle-orm";
import { appRouter } from "../server/trpc/app";
import { createCallerFactory } from "../server/trpc/trpc";
import { getDb, schema } from "../server/db/client";
import { hashPassword } from "../server/lib-crypto";
import type { AuthUser } from "../server/services/auth";
import type { Role } from "@kosttertib/shared";

export const db = getDb();
const createCaller = createCallerFactory(appRouter);
let seq = 0;
export const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export function callerFor(user: AuthUser | null, accessToken: string | null = null) {
  return createCaller({ db, user, accessToken });
}

export async function makeUser(orgId: string, role: Role, name = role): Promise<AuthUser> {
  const [u] = await db
    .insert(schema.users)
    .values({
      orgId,
      role,
      name,
      email: `${role}-${uid()}@contoh.test`,
      passwordHash: await hashPassword("rahasia123"),
    })
    .returning();
  return { id: u!.id, orgId, email: u!.email, name, role };
}

/** Satu organisasi lengkap dengan semua peran, satu kamar terisi dan satu kamar kosong. */
export async function makeWorld() {
  const [org] = await db
    .insert(schema.organizations)
    .values({ name: "Kos Uji", slug: `kos-${uid()}` })
    .returning();
  const orgId = org!.id;
  const owner = await makeUser(orgId, "owner");
  const manager = await makeUser(orgId, "manager");
  const technician = await makeUser(orgId, "technician");
  const tenantUser = await makeUser(orgId, "tenant");
  const tenant2User = await makeUser(orgId, "tenant");
  const prospect = await makeUser(orgId, "prospect");

  const mgr = callerFor(manager);
  const prop = await mgr.properties.list().then((l) => l[0]);
  const property =
    prop ??
    (await callerFor(owner).properties.create({ name: "Kos Melati", address: "Jl. Contoh 1" }));
  const room1 = await mgr.rooms.create({
    propertyId: property.id,
    number: "101",
    priceMonthly: 1_000_000,
    type: "Standar",
    facilities: ["Kasur"],
  });
  const room2 = await mgr.rooms.create({
    propertyId: property.id,
    number: "102",
    priceMonthly: 1_200_000,
    type: "AC",
    facilities: ["AC"],
  });
  const room3 = await mgr.rooms.create({
    propertyId: property.id,
    number: "103",
    priceMonthly: 900_000,
    type: "Standar",
    facilities: [],
  });
  const [tenant] = await db
    .insert(schema.tenants)
    .values({ orgId, userId: tenantUser.id, name: "Penghuni Satu" })
    .returning();
  const [tenant2] = await db
    .insert(schema.tenants)
    .values({ orgId, userId: tenant2User.id, name: "Penghuni Dua" })
    .returning();
  const contract = await mgr.contracts.create({
    roomId: room1.id,
    tenantId: tenant!.id,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    dueDay: 5,
    rent: 1_000_000,
    electricity: 100_000,
    water: 50_000,
    internet: 75_000,
    deposit: 500_000,
  });
  const contract2 = await mgr.contracts.create({
    roomId: room2.id,
    tenantId: tenant2!.id,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    dueDay: 10,
    rent: 1_200_000,
    deposit: 600_000,
  });
  return {
    org: org!,
    orgId,
    owner,
    manager,
    technician,
    tenantUser,
    tenant2User,
    prospect,
    property,
    room1,
    room2,
    room3,
    tenant: tenant!,
    tenant2: tenant2!,
    contract,
    contract2,
  };
}

export async function countAudit(orgId: string, action: string) {
  const rows = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.orgId, orgId));
  return rows.filter((r) => r.action === action).length;
}
