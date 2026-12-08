import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, schema } from "./db/client";
import { beat, cached, checkHealth } from "./services/health";
import { parseEnv } from "./env";
import { db, makeWorld, uid } from "../test/helpers";

const base = { DATABASE_URL: "x", AUTH_SECRET: "a".repeat(32) };
const off = parseEnv(base);
const waOn = parseEnv({ ...base, WHATSAPP_ENABLED: "true" });
const states = (h: Awaited<ReturnType<typeof checkHealth>>) =>
  Object.fromEntries(h.components.map((c) => [c.name, c.state]));

beforeEach(async () => {
  await db.delete(schema.serviceHeartbeats);
  await db.delete(schema.notificationLog);
});

describe("pemeriksaan kesehatan (T2d.11)", () => {
  it("sehat: basis data terjangkau dan worker baru berdetak", async () => {
    await beat(db);
    const h = await checkHealth(db, off);
    expect(h).toMatchObject({ status: "operational", httpStatus: 200 });
    expect(states(h)).toEqual({ database: "operational", worker: "operational" });
  });

  it("worker tidak berdetak atau basi: degraded, aplikasi inti tetap 200", async () => {
    expect(await checkHealth(db, off)).toMatchObject({ status: "degraded", httpStatus: 200 });
    await beat(db, new Date(Date.now() - 10 * 60_000));
    expect(states(await checkHealth(db, off)).worker).toBe("degraded");
  });

  it("basis data tidak terjangkau: down, 503, tanpa membocorkan detail", async () => {
    const dead = createDb("postgres://localhost:1/tidak_ada");
    const h = await checkHealth(dead.db, off);
    await dead.pool.end();
    expect(h).toMatchObject({ status: "down", httpStatus: 503 });
    expect(JSON.stringify(h)).not.toMatch(/localhost|ECONNREFUSED|tidak_ada/);
  });

  it("integrasi mati tidak ditampilkan; aktif tetapi semua kirim gagal: degraded", async () => {
    const w = await makeWorld();
    await beat(db);
    const log = (status: string) =>
      db.insert(schema.notificationLog).values({
        orgId: w.orgId,
        channel: "whatsapp",
        dedupeKey: uid(),
        status,
        error: "token rahasia ditolak",
      });
    await log("failed");
    expect(states(await checkHealth(db, off))).not.toHaveProperty("whatsapp");
    const h = await checkHealth(db, waOn);
    expect(states(h).whatsapp).toBe("degraded");
    expect(h.httpStatus).toBe(200);
    expect(JSON.stringify(h)).not.toContain("rahasia");
    await log("sent");
    expect(states(await checkHealth(db, waOn)).whatsapp).toBe("operational");
  });

  it("hasil disimpan sebentar agar pemantau tidak membebani basis data", async () => {
    let now = 0;
    const fn = vi.fn(async () => now);
    const get = cached(fn, 15_000, () => now);
    expect(await get()).toBe(0);
    now = 14_000;
    expect(await get()).toBe(0);
    now = 16_000;
    expect(await get()).toBe(16_000);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("rute /api/health mengembalikan status tanpa perlu masuk", async () => {
    await beat(db);
    const { GET } = await import("../app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "operational" });
  });
});
