import { and, eq, gt, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { notificationLog, serviceHeartbeats } from "../db/schema";
import { env, type Env } from "../env";
import { getDb } from "../db/client";

export type State = "operational" | "degraded" | "down";
export type Component = { name: "database" | "worker" | "whatsapp" | "midtrans"; state: State };
export type Health = {
  status: State;
  httpStatus: 200 | 503;
  checkedAt: string;
  components: Component[];
};

export const HEARTBEAT_MS = 30_000;
const STALE_MS = 3 * HEARTBEAT_MS;
const DB_TIMEOUT_MS = 3_000;
const CACHE_MS = 15_000;

export async function beat(db: Db, at = new Date()) {
  await db
    .insert(serviceHeartbeats)
    .values({ name: "worker", beatAt: at })
    .onConflictDoUpdate({ target: serviceHeartbeats.name, set: { beatAt: at } });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

async function workerState(db: Db, now: Date): Promise<State> {
  const [row] = await db
    .select()
    .from(serviceHeartbeats)
    .where(eq(serviceHeartbeats.name, "worker"));
  return row && now.getTime() - row.beatAt.getTime() <= STALE_MS ? "operational" : "degraded";
}

/** Terganggu bila dalam 24 jam ada kiriman gagal dan tidak satu pun berhasil. */
async function whatsappState(db: Db, now: Date): Promise<State> {
  const since = new Date(now.getTime() - 24 * 3_600_000);
  const [r] = await db
    .select({
      sent: sql<number>`count(*) filter (where ${notificationLog.status} = 'sent')::int`,
      failed: sql<number>`count(*) filter (where ${notificationLog.status} = 'failed')::int`,
    })
    .from(notificationLog)
    .where(and(eq(notificationLog.channel, "whatsapp"), gt(notificationLog.createdAt, since)));
  return r && r.failed > 0 && r.sent === 0 ? "degraded" : "operational";
}

/** Hanya nama komponen dan keadaan: tidak ada pesan galat atau alamat yang dikembalikan. */
export async function checkHealth(db: Db, config: Env, now = new Date()): Promise<Health> {
  const checkedAt = now.toISOString();
  try {
    await withTimeout(db.execute(sql`select 1`), DB_TIMEOUT_MS);
  } catch (e) {
    console.error("[health] basis data tidak terjangkau", e);
    return {
      status: "down",
      httpStatus: 503,
      checkedAt,
      components: [{ name: "database", state: "down" }],
    };
  }
  const safe = (p: Promise<State>) =>
    withTimeout(p, DB_TIMEOUT_MS).catch((e): State => {
      console.error("[health]", e);
      return "degraded";
    });
  const components: Component[] = [
    { name: "database", state: "operational" },
    { name: "worker", state: await safe(workerState(db, now)) },
  ];
  // Integrasi yang dimatikan lewat konfigurasi tidak ditampilkan.
  if (config.WHATSAPP_ENABLED)
    components.push({ name: "whatsapp", state: await safe(whatsappState(db, now)) });
  if (config.MIDTRANS_ENABLED)
    components.push({
      name: "midtrans",
      state: config.MIDTRANS_SERVER_KEY ? "operational" : "degraded",
    });
  const degraded = components.some((c) => c.state !== "operational");
  return {
    status: degraded ? "degraded" : "operational",
    httpStatus: 200,
    checkedAt,
    components,
  };
}

export function cached<T>(fn: () => Promise<T>, ttlMs: number, clock: () => number = Date.now) {
  let entry: { at: number; value: Promise<T> } | undefined;
  return () => {
    if (!entry || clock() - entry.at >= ttlMs) entry = { at: clock(), value: fn() };
    return entry.value;
  };
}

export const getHealth = cached(() => checkHealth(getDb(), env()), CACHE_MS);
