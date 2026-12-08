import { describe, expect, it, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { callerFor, db, uid } from "../test/helpers";
import { createContext } from "./context";
import { sessions, users } from "./db/schema";
import {
  authenticate,
  ACCESS_TTL_MS,
  MAX_FAILED_LOGINS,
  REFRESH_TTL_MS,
  login,
} from "./services/auth";
import { setMailer } from "./mailer";

const pass = "rahasia123";
async function newOwner() {
  const email = `owner-${uid()}@contoh.test`;
  await callerFor(null).auth.registerOrganization({
    orgName: "Kos Auth",
    name: "Pemilik",
    email,
    password: pass,
  });
  return email;
}
const code = async (p: Promise<unknown>) =>
  p.then(
    () => "OK",
    (e) => (e as { code: string }).code,
  );

const tokenIn = (body: string) => body.match(/#token=([A-Za-z0-9_-]+)/)![1]!;

describe("autentikasi (T1.2)", () => {
  let sent: string[] = [];
  beforeEach(() => {
    sent = [];
    setMailer({ enabled: true, send: async (_to, _s, body) => void sent.push(body) });
  });

  it("daftar organisasi menjadikan pendaftar pemilik; daftar publik selalu calon penghuni", async () => {
    const email = await newOwner();
    const [u] = await db.select().from(users).where(eq(users.email, email));
    expect(u!.role).toBe("owner");
    const [{ slug }] = await db.query.organizations.findMany({
      where: (o, { eq }) => eq(o.id, u!.orgId),
    });
    const pemail = `p-${uid()}@contoh.test`;
    // Peran tidak bisa dipilih: input tambahan "role" diabaikan/ditolak.
    await callerFor(null).auth.register({
      orgSlug: slug,
      name: "Calon",
      email: pemail,
      password: pass,
      ...({ role: "owner" } as object),
    });
    const [p] = await db.select().from(users).where(eq(users.email, pemail));
    expect(p!.role).toBe("prospect");
  });

  it("menolak email ganda dan kata sandi lemah", async () => {
    const email = await newOwner();
    expect(
      await code(
        callerFor(null).auth.registerOrganization({
          orgName: "X1",
          name: "Dua",
          email,
          password: pass,
        }),
      ),
    ).toBe("CONFLICT");
    expect(
      await code(
        callerFor(null).auth.registerOrganization({
          orgName: "X2",
          name: "Dua",
          email: `n-${uid()}@contoh.test`,
          password: "abc",
        }),
      ),
    ).toBe("BAD_REQUEST");
  });

  it("masuk berhasil, token mengautentikasi, dan keluar mencabut sesi", async () => {
    const email = await newOwner();
    const { tokens, user } = await callerFor(null).auth.login({ email, password: pass });
    const ctx = await createContext(new Headers({ authorization: `Bearer ${tokens.accessToken}` }));
    expect(ctx.user?.id).toBe(user.id);
    const me = await callerFor(ctx.user, ctx.accessToken).auth.me();
    expect(me.email).toBe(email);
    await callerFor(ctx.user, ctx.accessToken).auth.logout();
    expect(
      (await createContext(new Headers({ authorization: `Bearer ${tokens.accessToken}` }))).user,
    ).toBeNull();
  });

  it("kata sandi salah ditolak dengan pesan yang sama untuk email tak dikenal", async () => {
    const email = await newOwner();
    const a = await callerFor(null)
      .auth.login({ email, password: "salah12345" })
      .catch((e) => e.message);
    const b = await callerFor(null)
      .auth.login({ email: `x-${uid()}@contoh.test`, password: "salah12345" })
      .catch((e) => e.message);
    expect(a).toBe(b);
  });

  it("token akses kedaluwarsa ditolak; refresh memutar token dan token lama mati", async () => {
    const email = await newOwner();
    const { tokens } = await login(db, { email, password: pass });
    const later = new Date(Date.now() + ACCESS_TTL_MS + 1000);
    expect(await authenticate(db, tokens.accessToken, later)).toBeNull();
    expect(await authenticate(db, tokens.accessToken)).not.toBeNull();

    const fresh = await callerFor(null).auth.refresh({ refreshToken: tokens.refreshToken });
    expect(fresh.accessToken).not.toBe(tokens.accessToken);
    expect(await authenticate(db, tokens.accessToken)).toBeNull();
    expect(await authenticate(db, fresh.accessToken)).not.toBeNull();
    // Refresh token lama tidak bisa dipakai lagi.
    expect(await code(callerFor(null).auth.refresh({ refreshToken: tokens.refreshToken }))).toBe(
      "UNAUTHORIZED",
    );
  });

  it("refresh token kedaluwarsa ditolak", async () => {
    const email = await newOwner();
    const { tokens } = await login(db, { email, password: pass });
    const { refreshSession } = await import("./services/auth");
    await expect(
      refreshSession(db, tokens.refreshToken, new Date(Date.now() + REFRESH_TTL_MS + 1000)),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("membatasi percobaan masuk: terkunci setelah gagal berulang, termasuk kata sandi benar", async () => {
    const email = await newOwner();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      expect(await code(callerFor(null).auth.login({ email, password: "salah12345" }))).toBe(
        "UNAUTHORIZED",
      );
    }
    expect(await code(callerFor(null).auth.login({ email, password: pass }))).toBe(
      "TOO_MANY_REQUESTS",
    );
    // Setelah jendela berlalu, bisa masuk lagi.
    const later = new Date(Date.now() + 16 * 60 * 1000);
    await expect(login(db, { email, password: pass }, later)).resolves.toBeTruthy();
  });

  it("ubah kata sandi: sandi lama wajib, sesi lain dicabut, sesi berjalan tetap", async () => {
    const email = await newOwner();
    const a = (await callerFor(null).auth.login({ email, password: pass })).tokens;
    const b = (await callerFor(null).auth.login({ email, password: pass })).tokens;
    const userB = (await authenticate(db, b.accessToken))!;
    const c = callerFor(userB, b.accessToken);
    expect(
      await code(c.auth.changePassword({ current: "salahsekali1", next: "barubaru123" })),
    ).toBe("UNAUTHORIZED");
    await c.auth.changePassword({ current: pass, next: "barubaru123" });
    expect(await authenticate(db, a.accessToken)).toBeNull();
    expect(await authenticate(db, b.accessToken)).not.toBeNull();
    expect(await code(callerFor(null).auth.login({ email, password: pass }))).toBe("UNAUTHORIZED");
    expect(await code(callerFor(null).auth.login({ email, password: "barubaru123" }))).toBe("OK");
  });

  it("atur ulang kata sandi: token sekali pakai, kedaluwarsa, dan tidak membocorkan email", async () => {
    const email = await newOwner();
    await callerFor(null).auth.requestPasswordReset({ email: `tidak-ada-${uid()}@contoh.test` });
    expect(sent).toHaveLength(0);
    await callerFor(null).auth.requestPasswordReset({ email });
    expect(sent).toHaveLength(1);
    const token = tokenIn(sent[0]!);
    await callerFor(null).auth.resetPassword({ token, next: "sandibaru123" });
    expect(await code(callerFor(null).auth.login({ email, password: "sandibaru123" }))).toBe("OK");
    expect(await code(callerFor(null).auth.resetPassword({ token, next: "lainlagi123" }))).toBe(
      "BAD_REQUEST",
    );
    // Kedaluwarsa
    await callerFor(null).auth.requestPasswordReset({ email });
    const t2 = tokenIn(sent[1]!);
    const { resetPassword } = await import("./services/auth");
    await expect(
      resetPassword(db, { token: t2, next: "xxxxxxxx11" }, new Date(Date.now() + 2 * 3600 * 1000)),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("pencabutan peran berlaku pada permintaan berikutnya (peran dibaca dari DB)", async () => {
    const email = await newOwner();
    const { tokens } = await callerFor(null).auth.login({ email, password: pass });
    await db.update(users).set({ role: "prospect" }).where(eq(users.email, email));
    const ctx = await createContext(new Headers({ authorization: `Bearer ${tokens.accessToken}` }));
    expect(ctx.user?.role).toBe("prospect");
    expect(await code(callerFor(ctx.user).staff.list())).toBe("FORBIDDEN");
    await db.update(users).set({ active: false }).where(eq(users.email, email));
    expect(
      (await createContext(new Headers({ authorization: `Bearer ${tokens.accessToken}` }))).user,
    ).toBeNull();
  });

  it("hanya hash token yang tersimpan", async () => {
    const email = await newOwner();
    const { tokens } = await callerFor(null).auth.login({ email, password: pass });
    const rows = await db.select().from(sessions);
    expect(
      rows.some(
        (r) => r.accessHash === tokens.accessToken || r.refreshHash === tokens.refreshToken,
      ),
    ).toBe(false);
  });
});
