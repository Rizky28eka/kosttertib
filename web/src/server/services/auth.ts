import { TRPCError } from "@trpc/server";
import { and, eq, gt, gte, isNull, ne, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  loginAttempts,
  organizations,
  passwordResets,
  sessions,
  socialIdentities,
  users,
} from "../db/schema";
import {
  SocialTokenError,
  type SocialClaims,
  type SocialProvider,
  type SocialVerifier,
} from "../integrations/social";
import { hashPassword, hashToken, newToken, verifyPassword } from "../lib-crypto";
import { getMailer } from "../mailer";
import { env } from "../env";
import { audit } from "../audit";
import type { Role } from "@kosttertib/shared";

export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export type AuthUser = { id: string; orgId: string; email: string; name: string; role: Role };
export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
};

const DUMMY_HASH =
  "scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "kos"
  );
}

async function assertEmailFree(db: Db, email: string) {
  const [dup] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (dup) throw new TRPCError({ code: "CONFLICT", message: "Email sudah terdaftar" });
}

export async function registerOrganization(
  db: Db,
  input: { orgName: string; name: string; email: string; password: string },
) {
  await assertEmailFree(db, input.email);
  const passwordHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const slug = `${slugify(input.orgName)}-${newToken()
      .slice(0, 5)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "x")}`;
    const [org] = await tx.insert(organizations).values({ name: input.orgName, slug }).returning();
    const [user] = await tx
      .insert(users)
      .values({ orgId: org!.id, email: input.email, name: input.name, passwordHash, role: "owner" })
      .returning();
    await audit(tx, {
      orgId: org!.id,
      actorId: user!.id,
      action: "organization.create",
      entity: "organization",
      entityId: org!.id,
      after: { name: org!.name, slug },
    });
    return { orgSlug: slug, userId: user!.id };
  });
}

/** Pendaftaran publik: selalu menjadi calon penghuni; peran tidak bisa dipilih. */
export async function registerProspect(
  db: Db,
  input: { orgSlug: string; name: string; email: string; password: string },
) {
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.slug, input.orgSlug))
    .limit(1);
  if (!org) throw new TRPCError({ code: "NOT_FOUND", message: "Kode kos tidak ditemukan" });
  await assertEmailFree(db, input.email);
  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(users)
    .values({ orgId: org.id, email: input.email, name: input.name, passwordHash, role: "prospect" })
    .returning({ id: users.id });
  return { userId: user!.id };
}

export async function createSession(db: Db, userId: string, now = new Date()): Promise<TokenPair> {
  const accessToken = newToken();
  const refreshToken = newToken();
  const accessExpiresAt = new Date(now.getTime() + ACCESS_TTL_MS);
  const refreshExpiresAt = new Date(now.getTime() + REFRESH_TTL_MS);
  await db.insert(sessions).values({
    userId,
    accessHash: hashToken(accessToken),
    refreshHash: hashToken(refreshToken),
    accessExpiresAt,
    refreshExpiresAt,
  });
  return { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt };
}

export async function login(db: Db, input: { email: string; password: string }, now = new Date()) {
  const since = new Date(now.getTime() - LOCKOUT_WINDOW_MS);
  const [lastOk] = await db
    .select({ at: sql<Date>`max(${loginAttempts.at})` })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, input.email),
        eq(loginAttempts.success, true),
        gte(loginAttempts.at, since),
      ),
    );
  const from = lastOk?.at && new Date(lastOk.at) > since ? new Date(lastOk.at) : since;
  const [fails] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, input.email),
        eq(loginAttempts.success, false),
        gt(loginAttempts.at, from),
      ),
    );
  if ((fails?.n ?? 0) >= MAX_FAILED_LOGINS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.",
    });
  }

  const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  const ok = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  const valid = !!user && user.active && ok;
  await db.insert(loginAttempts).values({ email: input.email, success: valid, at: now });
  if (!valid || !user)
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Email atau kata sandi salah" });

  const tokens = await createSession(db, user.id, now);
  return { tokens, user: toAuthUser(user) };
}

function toAuthUser(u: typeof users.$inferSelect): AuthUser {
  return { id: u.id, orgId: u.orgId, email: u.email, name: u.name, role: u.role };
}

/** Peran dibaca dari basis data pada setiap permintaan, jadi pencabutan peran langsung berlaku. */
export async function authenticate(
  db: Db,
  accessToken: string,
  now = new Date(),
): Promise<AuthUser | null> {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.accessHash, hashToken(accessToken)), gt(sessions.accessExpiresAt, now)))
    .limit(1);
  if (!row || !row.user.active) return null;
  return toAuthUser(row.user);
}

/** Memutar token: refresh token lama langsung tidak berlaku. */
export async function refreshSession(
  db: Db,
  refreshToken: string,
  now = new Date(),
): Promise<TokenPair> {
  const [s] = await db
    .select()
    .from(sessions)
    .where(
      and(eq(sessions.refreshHash, hashToken(refreshToken)), gt(sessions.refreshExpiresAt, now)),
    )
    .limit(1);
  if (!s)
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sesi berakhir, silakan masuk lagi" });
  const [u] = await db.select().from(users).where(eq(users.id, s.userId)).limit(1);
  if (!u?.active) throw new TRPCError({ code: "UNAUTHORIZED", message: "Akun tidak aktif" });
  const accessToken = newToken();
  const newRefresh = newToken();
  const accessExpiresAt = new Date(now.getTime() + ACCESS_TTL_MS);
  await db
    .update(sessions)
    .set({
      accessHash: hashToken(accessToken),
      refreshHash: hashToken(newRefresh),
      accessExpiresAt,
    })
    // Hanya pemakai pertama token ini yang berhasil memutarnya.
    .where(and(eq(sessions.id, s.id), eq(sessions.refreshHash, s.refreshHash)))
    .returning({ id: sessions.id })
    .then((rows) => {
      if (rows.length === 0)
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Sesi berakhir, silakan masuk lagi" });
    });
  return {
    accessToken,
    refreshToken: newRefresh,
    accessExpiresAt,
    refreshExpiresAt: s.refreshExpiresAt,
  };
}

export async function logout(db: Db, accessToken: string) {
  await db.delete(sessions).where(eq(sessions.accessHash, hashToken(accessToken)));
}

export async function changePassword(
  db: Db,
  user: AuthUser,
  input: { current: string; next: string },
  currentAccessToken?: string,
) {
  const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!row || !(await verifyPassword(input.current, row.passwordHash))) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Kata sandi saat ini salah" });
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(input.next) })
    .where(eq(users.id, user.id));
  // Sesi lain dicabut; sesi yang sedang dipakai dipertahankan.
  const keep = currentAccessToken ? hashToken(currentAccessToken) : "";
  await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.accessHash, keep)));
  await audit(db, {
    orgId: user.orgId,
    actorId: user.id,
    action: "user.password_change",
    entity: "user",
    entityId: user.id,
  });
}

export const MAX_RESETS_PER_HOUR = 3;

/** Selalu berhasil agar tidak membocorkan email yang terdaftar. */
export async function requestPasswordReset(db: Db, email: string, now = new Date()) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.active) return;
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.userId, user.id),
        gt(passwordResets.createdAt, new Date(now.getTime() - 3_600_000)),
      ),
    );
  if ((recent?.n ?? 0) >= MAX_RESETS_PER_HOUR) return;
  const token = newToken();
  await db.insert(passwordResets).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + RESET_TTL_MS),
  });
  // Token di bagian #: tidak ikut terkirim ke server sehingga tidak masuk log.
  const link = `${env().APP_URL}/reset#token=${token}`;
  const body = [
    `Halo ${user.name},`,
    "",
    "Buka tautan berikut untuk membuat kata sandi baru. Berlaku 1 jam dan hanya sekali.",
    link,
    "",
    "Abaikan email ini bila bukan Anda yang meminta; kata sandi Anda tidak berubah.",
  ].join("\n");
  // Tidak ditunggu agar lama respons tidak membedakan email terdaftar.
  void getMailer()
    .send(user.email, "Atur ulang kata sandi KostTertib", body)
    .catch((e) => console.error("[mailer] gagal mengirim email atur ulang", e));
}

export async function resetPassword(
  db: Db,
  input: { token: string; next: string },
  now = new Date(),
) {
  const [r] = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, hashToken(input.token)),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now),
      ),
    )
    .limit(1);
  if (!r)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Tautan atur ulang tidak valid atau kedaluwarsa",
    });
  const [user] = await db.select().from(users).where(eq(users.id, r.userId)).limit(1);
  const passwordHash = await hashPassword(input.next);
  await db.transaction(async (tx) => {
    // Klaim token dulu agar tidak bisa dipakai dua kali bersamaan.
    const claimed = await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(and(eq(passwordResets.id, r.id), isNull(passwordResets.usedAt)))
      .returning({ id: passwordResets.id });
    if (claimed.length === 0)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Tautan atur ulang tidak valid atau kedaluwarsa",
      });
    await tx.update(users).set({ passwordHash }).where(eq(users.id, r.userId));
    await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(and(eq(passwordResets.userId, r.userId), isNull(passwordResets.usedAt)));
    await tx.delete(sessions).where(eq(sessions.userId, r.userId));
    if (user)
      await audit(tx, {
        orgId: user.orgId,
        actorId: user.id,
        action: "user.password_reset",
        entity: "user",
        entityId: user.id,
      });
  });
}

/** Peran yang boleh masuk dan dibuat lewat masuk sosial. Staf hanya lewat undangan dan kata sandi. */
const SOCIAL_ROLES: Role[] = ["tenant", "prospect"];

/**
 * Masuk dengan Google/Apple. Urutan: tautan (provider, sub) yang ada; lalu akun dengan email sama yang
 * terverifikasi (hanya peran penghuni/calon penghuni); lalu akun baru calon penghuni di kos yang dipilih.
 * Semua penolakan memakai pesan yang tidak membocorkan peran atau keberadaan akun.
 */
export async function socialSignIn(
  db: Db,
  verifier: SocialVerifier,
  input: { provider: SocialProvider; idToken: string; nonce: string; orgSlug?: string },
  now = new Date(),
) {
  if (!verifier.enabled(input.provider))
    throw new TRPCError({ code: "FORBIDDEN", message: "Masuk dengan penyedia ini belum aktif" });
  let claims: SocialClaims;
  try {
    claims = await verifier.verify(input.provider, input.idToken, input.nonce);
  } catch (e) {
    if (e instanceof SocialTokenError)
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Masuk gagal. Coba lagi." });
    throw e;
  }
  const refused = () =>
    new TRPCError({
      code: "FORBIDDEN",
      message: "Akun ini tidak dapat masuk dengan cara ini. Gunakan email dan kata sandi.",
    });

  const [linked] = await db
    .select({ user: users })
    .from(socialIdentities)
    .innerJoin(users, eq(users.id, socialIdentities.userId))
    .where(
      and(
        eq(socialIdentities.provider, claims.provider),
        eq(socialIdentities.subject, claims.subject),
      ),
    )
    .limit(1);

  let user = linked?.user;
  if (user) {
    if (!user.active || !SOCIAL_ROLES.includes(user.role)) throw refused();
  } else {
    if (!claims.email || !claims.emailVerified)
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Email dari penyedia belum terverifikasi. Gunakan email dan kata sandi.",
      });
    const [existing] = await db.select().from(users).where(eq(users.email, claims.email)).limit(1);
    if (existing) {
      if (!existing.active || !SOCIAL_ROLES.includes(existing.role)) throw refused();
      user = existing;
    } else {
      if (!input.orgSlug)
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Masukkan kode kos untuk mendaftar",
        });
      const [org] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.slug, input.orgSlug))
        .limit(1);
      if (!org) throw new TRPCError({ code: "NOT_FOUND", message: "Kode kos tidak ditemukan" });
      // Kata sandi acak yang tidak diketahui siapa pun: akun ini hanya bisa masuk lewat penyedia
      // sampai pengguna memakai "lupa kata sandi".
      const [created] = await db
        .insert(users)
        .values({
          orgId: org.id,
          email: claims.email,
          name: (claims.name ?? claims.email.split("@")[0] ?? "Penghuni").slice(0, 120),
          passwordHash: await hashPassword(newToken()),
          role: "prospect",
        })
        .returning();
      user = created!;
    }
    await db
      .insert(socialIdentities)
      .values({
        userId: user.id,
        provider: claims.provider,
        subject: claims.subject,
        email: claims.email,
      })
      .onConflictDoNothing();
  }
  const tokens = await createSession(db, user.id, now);
  return { tokens, user: toAuthUser(user) };
}
