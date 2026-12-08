import { readFile } from "node:fs/promises";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { agreements, files, organizations, properties, roomBookings, rooms } from "../db/schema";

/** Kamar yang boleh ditawarkan ke publik: kosong, tidak dipesan, tanpa draf kontrak. */
async function offerable(db: Db, propertyId: string, now = new Date()) {
  const list = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.propertyId, propertyId), eq(rooms.status, "available")))
    .orderBy(asc(rooms.number));
  if (list.length === 0) return [];
  const ids = list.map((r) => r.id);
  const booked = await db
    .select()
    .from(roomBookings)
    .where(
      and(
        inArray(roomBookings.roomId, ids),
        inArray(roomBookings.status, ["pending_dp", "confirmed"]),
      ),
    );
  const drafted = await db
    .select({ roomId: agreements.roomId })
    .from(agreements)
    .where(and(inArray(agreements.roomId, ids), eq(agreements.status, "pending")));
  const held = new Set([
    ...booked.filter((b) => b.status === "confirmed" || b.expiresAt > now).map((b) => b.roomId),
    ...drafted.map((d) => d.roomId),
  ]);
  return list.filter((r) => !held.has(r.id));
}

/**
 * Data untuk halaman publik, tanpa login. Hanya kolom yang disebut di sini yang keluar:
 * tidak ada nama penghuni, kamar terisi, atau angka keuangan.
 */
export async function getListing(db: Db, slug: string) {
  const [row] = await db
    .select({ property: properties, orgSlug: organizations.slug })
    .from(properties)
    .innerJoin(organizations, eq(organizations.id, properties.orgId))
    .where(and(eq(properties.publicSlug, slug), eq(properties.published, true)))
    .limit(1);
  if (!row) return null;
  const vacant = await offerable(db, row.property.id);
  return {
    name: row.property.name,
    address: row.property.address,
    contactPhone: row.property.contactPhone,
    joinCode: row.orgSlug,
    rooms: vacant.map((r) => ({
      id: r.id,
      number: r.number,
      type: r.type,
      priceMonthly: r.priceMonthly,
      facilities: r.facilities,
      hasPhoto: r.photoFileId !== null,
    })),
  };
}

/** Foto kamar untuk publik, hanya selama kamarnya benar-benar ditawarkan. */
export async function getPublicPhoto(db: Db, roomId: string) {
  const [row] = await db
    .select({ propertyId: rooms.propertyId, fileId: rooms.photoFileId })
    .from(rooms)
    .innerJoin(properties, eq(properties.id, rooms.propertyId))
    .where(and(eq(rooms.id, roomId), eq(properties.published, true)))
    .limit(1);
  if (!row?.fileId) return null;
  if (!(await offerable(db, row.propertyId)).some((r) => r.id === roomId)) return null;
  const [f] = await db.select().from(files).where(eq(files.id, row.fileId)).limit(1);
  return f ? { mime: f.mime, bytes: await readFile(f.path) } : null;
}
