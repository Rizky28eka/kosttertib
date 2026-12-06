import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWK } from "jose";
import { callerFor, db, makeUser, uid } from "../test/helpers";
import { organizations, socialIdentities, users } from "./db/schema";
import {
  createSocialVerifier,
  setSocialVerifier,
  SocialTokenError,
  type SocialProvider,
} from "./integrations/social";

const AUD = "kosttertib-test-client";
const NOW = new Date("2026-12-01T00:00:00Z");
let priv: CryptoKey;
let jwks: { keys: JWK[] };

beforeAll(async () => {
  const kp = await generateKeyPair("RS256");
  priv = kp.privateKey as CryptoKey;
  jwks = { keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256" }] };
});

// Adaptor tiruan: kunci lokal, jadi tes dan CI tidak butuh kredensial atau jaringan.
function fakeVerifier(enabled = { google: true, apple: true }) {
  return createSocialVerifier(
    {
      google: { enabled: enabled.google, audiences: [AUD] },
      apple: { enabled: enabled.apple, audiences: [AUD] },
    },
    () => createLocalJWKSet(jwks),
    () => NOW,
  );
}

type Claims = Record<string, unknown>;
async function token(
  provider: SocialProvider,
  claims: Claims = {},
  opts: { exp?: Date; aud?: string } = {},
) {
  const iss = provider === "google" ? "https://accounts.google.com" : "https://appleid.apple.com";
  return new SignJWT({ nonce: "nonce-1234567890abcd", ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(iss)
    .setAudience(opts.aud ?? AUD)
    .setSubject((claims.sub as string) ?? `sub-${uid()}`)
    .setIssuedAt(Math.floor(NOW.getTime() / 1000) - 10)
    .setExpirationTime(opts.exp ?? new Date(NOW.getTime() + 600_000))
    .sign(priv);
}

describe("verifikasi ID token (T3.1c)", () => {
  const v = () => fakeVerifier();
  const nonce = "nonce-1234567890abcd";

  it("token sah diterima dan klaim dibaca", async () => {
    const c = await v().verify(
      "google",
      await token("google", { email: "A@B.id", email_verified: true }),
      nonce,
    );
    expect(c.email).toBe("a@b.id");
    expect(c.emailVerified).toBe(true);
  });
  it("kedaluwarsa, audiens salah, nonce salah, dan penerbit salah ditolak", async () => {
    const expired = await token("google", {}, { exp: new Date(NOW.getTime() - 1000) });
    await expect(v().verify("google", expired, nonce)).rejects.toBeInstanceOf(SocialTokenError);
    const wrongAud = await token("google", {}, { aud: "klien-orang-lain" });
    await expect(v().verify("google", wrongAud, nonce)).rejects.toBeInstanceOf(SocialTokenError);
    await expect(
      v().verify("google", await token("google"), "nonce-lain-1234567"),
    ).rejects.toBeInstanceOf(SocialTokenError);
    // Token Apple tidak boleh dipakai sebagai token Google.
    await expect(v().verify("google", await token("apple"), nonce)).rejects.toBeInstanceOf(
      SocialTokenError,
    );
  });
  it("Apple: nonce dalam bentuk SHA-256 cocok dengan nonce mentah", async () => {
    const hashed = createHash("sha256").update(nonce).digest("hex");
    const c = await v().verify("apple", await token("apple", { nonce: hashed }), nonce);
    expect(c.provider).toBe("apple");
  });
  it("saklar mati per penyedia", async () => {
    const off = fakeVerifier({ google: false, apple: true });
    expect(off.enabled("google")).toBe(false);
    await expect(off.verify("google", await token("google"), nonce)).rejects.toBeInstanceOf(
      SocialTokenError,
    );
  });
});

describe("penautan akun masuk sosial (T3.1c)", () => {
  let orgSlug = "";
  let orgId = "";
  const nonce = "nonce-1234567890abcd";
  const social = (idToken: string, extra: { orgSlug?: string } = {}) =>
    callerFor(null).auth.social({ provider: "google", idToken, nonce, ...extra });
  const code = (p: Promise<unknown>) =>
    p.then(
      () => "OK",
      (e) => (e as { code: string }).code,
    );

  beforeAll(async () => {
    setSocialVerifier(fakeVerifier());
    const email = `owner-${uid()}@contoh.test`;
    await callerFor(null).auth.registerOrganization({
      orgName: `Kos Sosial ${uid()}`,
      name: "Pemilik",
      email,
      password: "rahasia123",
    });
    const [u] = await db.select().from(users).where(eq(users.email, email));
    const [o] = await db.select().from(organizations).where(eq(organizations.id, u!.orgId));
    orgSlug = o!.slug;
    orgId = o!.id;
  });
  afterAll(() => setSocialVerifier(null));

  it("akun baru: dibuat sebagai calon penghuni, dan masuk berikutnya memakai tautan yang sama", async () => {
    const sub = `sub-${uid()}`;
    const email = `baru-${uid()}@contoh.test`;
    const r = await social(
      await token("google", { sub, email, email_verified: true, name: "Rina" }),
      { orgSlug },
    );
    expect(r.user.role).toBe("prospect");
    expect(r.tokens.accessToken).toBeTruthy();
    const again = await social(await token("google", { sub, email, email_verified: true }));
    expect(again.user.id).toBe(r.user.id);
    const links = await db.select().from(socialIdentities).where(eq(socialIdentities.subject, sub));
    expect(links).toHaveLength(1);
  });

  it("akun baru tanpa kode kos diminta kode kos; kode kos salah ditolak", async () => {
    const t = await token("google", { email: `x-${uid()}@contoh.test`, email_verified: true });
    expect(await code(social(t))).toBe("PRECONDITION_FAILED");
    expect(await code(social(t, { orgSlug: "tidak-ada-kos" }))).toBe("NOT_FOUND");
  });

  it("email terverifikasi dan sama: tertaut ke akun penghuni yang ada", async () => {
    const tenant = await makeUser(orgId, "tenant");
    const r = await social(await token("google", { email: tenant.email, email_verified: true }));
    expect(r.user.id).toBe(tenant.id);
    expect(r.user.role).toBe("tenant");
  });

  it("email belum terverifikasi: tidak ditautkan dan tidak membuat akun", async () => {
    const tenant = await makeUser(orgId, "tenant");
    expect(
      await code(social(await token("google", { email: tenant.email, email_verified: false }))),
    ).toBe("FORBIDDEN");
    const fresh = `belum-${uid()}@contoh.test`;
    expect(
      await code(
        social(await token("google", { email: fresh, email_verified: false }), { orgSlug }),
      ),
    ).toBe("FORBIDDEN");
    expect(await db.select().from(users).where(eq(users.email, fresh))).toHaveLength(0);
  });

  it.each(["owner", "manager", "technician"] as const)(
    "staf (%s) tidak bisa masuk atau dibuat lewat masuk sosial; perannya tidak berubah",
    async (role) => {
      const staff = await makeUser(orgId, role);
      expect(
        await code(
          social(await token("google", { email: staff.email, email_verified: true }), { orgSlug }),
        ),
      ).toBe("FORBIDDEN");
      const [u] = await db.select().from(users).where(eq(users.id, staff.id));
      expect(u!.role).toBe(role);
      expect(
        await db.select().from(socialIdentities).where(eq(socialIdentities.userId, staff.id)),
      ).toHaveLength(0);
    },
  );

  it("token tidak sah tidak membuat sesi; penyedia mati ditolak", async () => {
    const bad = await token(
      "google",
      { email: `y-${uid()}@contoh.test`, email_verified: true },
      { aud: "lain" },
    );
    expect(await code(social(bad, { orgSlug }))).toBe("UNAUTHORIZED");
    setSocialVerifier(fakeVerifier({ google: false, apple: true }));
    expect(await code(social(await token("google"), { orgSlug }))).toBe("FORBIDDEN");
    expect(await callerFor(null).auth.socialProviders()).toEqual({ google: false, apple: true });
    setSocialVerifier(fakeVerifier());
  });
});
