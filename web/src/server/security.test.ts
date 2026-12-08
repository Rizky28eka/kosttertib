import { describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, db, makeUser, makeWorld } from "../test/helpers";
import { schema } from "./db/client";
import { crossOrigin, safePath } from "./lib-http";
import { readUpload, saveUpload } from "./services/files";
import { createSession, refreshSession, resetPassword } from "./services/auth";
import { hashToken } from "./lib-crypto";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

describe("S1/S2: pengalihan setelah pembaruan sesi", () => {
  it("hanya jalur di situs sendiri", () => {
    expect(safePath("/rooms?e=1")).toBe("/rooms?e=1");
    for (const bad of [
      "//evil.example",
      "/\\evil.example",
      "/\\/evil.example",
      "https://evil.example",
      "evil",
      "/\t/evil.example",
      null,
    ])
      expect(safePath(bad)).toBe("/dashboard");
  });

  it("rute mengalihkan dengan alamat relatif, bukan alamat internal server", async () => {
    vi.doMock("next/headers", () => ({
      cookies: async () => ({ get: () => undefined, delete: () => undefined }),
    }));
    const { GET } = await import("../app/auth/refresh/route");
    const res = await GET(new Request("http://localhost:3100/auth/refresh?next=/rooms"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login");
    vi.doUnmock("next/headers");
  });
});

describe("S3: berkas hanya untuk yang berkepentingan", () => {
  it("teknisi hanya foto tiket yang ditugaskan kepadanya", async () => {
    const w = await makeWorld();
    const mgr = callerFor(w.manager);
    const proof = (await saveUpload(db, w.tenantUser, PNG)).id;
    const photo = (await saveUpload(db, w.tenantUser, PNG)).id;
    const ticket = await callerFor(w.tenantUser).tickets.create({
      title: "Keran bocor",
      photoFileId: photo,
    });
    await expect(readUpload(db, w.technician, proof)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readUpload(db, w.technician, photo)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await mgr.tickets.assign({ id: ticket.id, technicianId: w.technician.id });
    await expect(readUpload(db, w.technician, photo)).resolves.toMatchObject({ mime: "image/png" });
    const another = await makeUser(w.orgId, "technician");
    await expect(readUpload(db, another, photo)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readUpload(db, w.manager, proof)).resolves.toBeTruthy();
  });
});

describe("S5: galat internal tidak bocor", () => {
  it("klien hanya menerima pesan umum", async () => {
    const { appRouter } = await import("./trpc/app");
    const { fetchRequestHandler } = await import("@trpc/server/adapters/fetch");
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await fetchRequestHandler({
      endpoint: "/api/trpc",
      req: new Request("http://x/api/trpc/auth.login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ json: { email: "a@contoh.test", password: "x" } }),
      }),
      router: appRouter,
      createContext: () => ({
        db: {
          select: () => {
            throw new Error("Failed query: select rahasia_internal");
          },
        } as never,
        user: null,
        accessToken: null,
      }),
    });
    const body = await res.text();
    expect(res.status).toBe(500);
    expect(body).not.toContain("rahasia_internal");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("S6: asal permintaan", () => {
  const req = (headers: Record<string, string>, method = "POST") =>
    new Request("http://localhost:3100/api/trpc/x", { method, headers });
  it("menolak asal lain untuk permintaan bercookie", () => {
    const host = "kosttertib.hellobolo.id";
    expect(crossOrigin(req({ origin: "https://lain.hellobolo.id", host }))).toBe(true);
    expect(crossOrigin(req({ origin: "null", host }))).toBe(true);
    expect(crossOrigin(req({ origin: `https://${host}`, host }))).toBe(false);
    expect(crossOrigin(req({ host }))).toBe(false); // klien non-browser
    expect(
      crossOrigin(req({ origin: "https://lain.example", host, authorization: "Bearer x" })),
    ).toBe(false);
    expect(crossOrigin(req({ origin: "https://lain.example", host }, "GET"))).toBe(false);
  });
});

describe("S7: token sekali pakai", () => {
  it("satu refresh token hanya bisa diputar sekali walau dipakai bersamaan", async () => {
    const w = await makeWorld();
    const t = await createSession(db, w.owner.id);
    const results = await Promise.allSettled([
      refreshSession(db, t.refreshToken),
      refreshSession(db, t.refreshToken),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("token atur ulang hanya sekali dan membatalkan token lain milik akun itu", async () => {
    const w = await makeWorld();
    const make = (token: string) =>
      db.insert(schema.passwordResets).values({
        userId: w.owner.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 60_000),
      });
    await make("token-pertama-123");
    await make("token-kedua-45678");
    const both = await Promise.allSettled([
      resetPassword(db, { token: "token-pertama-123", next: "sandi-baru-123" }),
      resetPassword(db, { token: "token-pertama-123", next: "sandi-lain-123" }),
    ]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(
      resetPassword(db, { token: "token-kedua-45678", next: "sandi-baru-456" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const rows = await db
      .select()
      .from(schema.passwordResets)
      .where(eq(schema.passwordResets.userId, w.owner.id));
    expect(rows.every((r) => r.usedAt)).toBe(true);
  });
});
