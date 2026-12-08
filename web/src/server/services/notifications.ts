import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { NOTIFICATION_TYPES, type NotificationType } from "@kosttertib/shared";
import type { Db } from "../db/client";
import {
  contracts,
  notificationDeliveries,
  notificationPreferences,
  notifications,
  tenants,
  users,
} from "../db/schema";
import { env } from "../env";
import { getMailer, type Mailer } from "../mailer";

type Writer = Pick<Db, "select" | "insert">;

const DEFAULTS = { inApp: true, push: true, email: false };
const MAX_ATTEMPTS = 3;

export type NewNotification = {
  orgId: string;
  userIds: (string | null | undefined)[];
  type: NotificationType;
  title: string;
  body: string;
  /** Alamat halaman di web; mobile memetakannya ke layar. */
  link: string;
  /** Kunci per pengguna: kejadian yang sama tidak memberi tahu dua kali. */
  key: string;
};

/**
 * Mencatat notifikasi. Dipanggil dengan transaksi yang sama dengan kejadiannya.
 * Pengiriman ke luar aplikasi hanya diantrekan; dikerjakan `deliverPending`.
 */
export async function notify(db: Writer, n: NewNotification): Promise<void> {
  const ids = [...new Set(n.userIds.filter((id): id is string => !!id))];
  if (!ids.length) return;
  const prefs = await db
    .select()
    .from(notificationPreferences)
    .where(
      and(inArray(notificationPreferences.userId, ids), eq(notificationPreferences.type, n.type)),
    );
  const of = new Map(prefs.map((p) => [p.userId, p]));
  const rows = ids.flatMap((userId) => {
    const p = of.get(userId) ?? DEFAULTS;
    if (!p.inApp && !p.push && !p.email) return [];
    return [
      {
        orgId: n.orgId,
        userId,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        dedupeKey: n.key,
        inApp: p.inApp,
      },
    ];
  });
  if (!rows.length) return;
  const created = await db
    .insert(notifications)
    .values(rows)
    .onConflictDoNothing()
    .returning({ id: notifications.id, userId: notifications.userId });
  const out = created.flatMap((c) => {
    const p = of.get(c.userId) ?? DEFAULTS;
    return (["push", "email"] as const)
      .filter((channel) => p[channel])
      .map((channel) => ({ notificationId: c.id, userId: c.userId, channel }));
  });
  if (out.length) await db.insert(notificationDeliveries).values(out);
}

/** Pemilik dan pengelola aktif di organisasi. */
export async function managersOf(db: Pick<Db, "select">, orgId: string) {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.orgId, orgId),
        eq(users.active, true),
        inArray(users.role, ["owner", "manager"]),
      ),
    );
  return rows.map((r) => r.id);
}

/** Akun penghuni pemilik sebuah kontrak, bila punya akun. */
export async function residentOf(db: Pick<Db, "select">, contractId: string) {
  const [r] = await db
    .select({ userId: tenants.userId })
    .from(contracts)
    .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
    .where(eq(contracts.id, contractId))
    .limit(1);
  return r?.userId ?? null;
}

export async function preferencesOf(db: Pick<Db, "select">, userId: string) {
  const rows = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId));
  return NOTIFICATION_TYPES.map((type) => {
    const p = rows.find((r) => r.type === type) ?? DEFAULTS;
    return { type, inApp: p.inApp, push: p.push, email: p.email };
  });
}

export interface PushPort {
  enabled: boolean;
  send(userId: string, message: { title: string; body: string; link: string }): Promise<void>;
}

export const disabledPush: PushPort = { enabled: false, send: async () => {} };
/** Tiruan: tercatat terkirim, tidak ada yang sampai ke perangkat. */
export const simulatedPush: PushPort = { enabled: true, send: async () => {} };
export const getPush = () => (env().PUSH_SIMULATION ? simulatedPush : disabledPush);

/** Mengirim antrean push/email. Kanal yang mati ditandai `skipped`; gagal dicoba tiga kali. */
export async function deliverPending(
  db: Db,
  ports: { push: PushPort; mailer: Mailer } = { push: getPush(), mailer: getMailer() },
) {
  // ponytail: satu worker, tanpa penguncian baris; pakai SKIP LOCKED bila worker diperbanyak.
  const rows = await db
    .select({ d: notificationDeliveries, n: notifications, email: users.email })
    .from(notificationDeliveries)
    .innerJoin(notifications, eq(notifications.id, notificationDeliveries.notificationId))
    .innerJoin(users, eq(users.id, notificationDeliveries.userId))
    .where(
      and(
        eq(notificationDeliveries.status, "pending"),
        lt(notificationDeliveries.attempts, MAX_ATTEMPTS),
      ),
    )
    .orderBy(asc(notificationDeliveries.createdAt))
    .limit(200);
  let sent = 0;
  for (const { d, n, email } of rows) {
    const port = d.channel === "push" ? ports.push : ports.mailer;
    let patch: Partial<typeof notificationDeliveries.$inferInsert>;
    if (!port.enabled) patch = { status: "skipped" };
    else
      try {
        if (d.channel === "push") await ports.push.send(d.userId, n);
        else await ports.mailer.send(email, n.title, n.body);
        patch = { status: "sent", attempts: d.attempts + 1, error: null };
        sent++;
      } catch (e) {
        const attempts = d.attempts + 1;
        patch = {
          status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
          attempts,
          error: (e as Error).message.slice(0, 300),
        };
      }
    await db.update(notificationDeliveries).set(patch).where(eq(notificationDeliveries.id, d.id));
  }
  return { sent };
}

export async function eraseUserNotifications(db: Pick<Db, "delete">, userId: string) {
  // Antrean kirim ikut terhapus (cascade).
  await db.delete(notifications).where(eq(notifications.userId, userId));
  await db.delete(notificationPreferences).where(eq(notificationPreferences.userId, userId));
}
