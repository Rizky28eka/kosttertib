import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWK } from "jose";
import { makeWorld } from "@/test/helpers";
import { createSocialVerifier, setSocialVerifier } from "@/server/integrations/social";

const mocks = vi.hoisted(() => ({
  allow: vi.fn(async () => true),
  setCookies: vi.fn(async () => undefined),
}));
vi.mock("@/lib/limit", () => ({ allowAuthAttempt: mocks.allow, TOO_MANY: "Terlalu banyak." }));
vi.mock("@/lib/session", () => ({
  setSessionCookies: mocks.setCookies,
  clearSessionCookies: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

const { googleLoginAction } = await import("./actions");

const AUD = "kosttertib-test-client";
const NONCE = "nonce-web-1234567890";
let priv: CryptoKey;

beforeAll(async () => {
  const kp = await generateKeyPair("RS256");
  priv = kp.privateKey as CryptoKey;
  const jwks: { keys: JWK[] } = {
    keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256" }],
  };
  setSocialVerifier(
    createSocialVerifier(
      {
        google: { enabled: true, audiences: [AUD] },
        apple: { enabled: false, audiences: [] },
      },
      () => createLocalJWKSet(jwks),
    ),
  );
});
afterAll(() => setSocialVerifier(null));
beforeEach(() => {
  mocks.allow.mockResolvedValue(true);
  mocks.setCookies.mockClear();
});

const idToken = (email: string) =>
  new SignJWT({ nonce: NONCE, email, email_verified: true })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer("https://accounts.google.com")
    .setAudience(AUD)
    .setSubject(`sub-${email}`)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(priv);

describe("googleLoginAction (T2d.13)", () => {
  it("penghuni dengan email yang sama masuk: cookie sesi disetel lalu ke dasbor", async () => {
    const w = await makeWorld();
    await expect(
      googleLoginAction({ idToken: await idToken(w.tenantUser.email), nonce: NONCE }),
    ).rejects.toThrow("REDIRECT:/dashboard");
    expect(mocks.setCookies).toHaveBeenCalledOnce();
  });

  it("pemilik dan pengelola ditolak walau emailnya terverifikasi; tidak ada cookie", async () => {
    const w = await makeWorld();
    for (const u of [w.owner, w.manager]) {
      const res = await googleLoginAction({ idToken: await idToken(u.email), nonce: NONCE });
      expect(res).toEqual({ error: expect.stringMatching(/tidak dapat masuk/) });
    }
    expect(mocks.setCookies).not.toHaveBeenCalled();
  });

  it("token salah, nonce salah, dan input aneh menjadi galat umum tanpa cookie", async () => {
    const w = await makeWorld();
    const good = await idToken(w.tenantUser.email);
    for (const input of [
      { idToken: good, nonce: "nonce-lain-1234567890" },
      { idToken: "bukan-jwt-sama-sekali-bukan", nonce: NONCE },
      { idToken: 123 as unknown as string, nonce: NONCE },
    ])
      expect(await googleLoginAction(input)).toEqual({ error: "Masuk gagal. Coba lagi." });
    expect(mocks.setCookies).not.toHaveBeenCalled();
  });

  it("dibatasi lajunya, dan akun baru butuh kode kos yang benar", async () => {
    mocks.allow.mockResolvedValue(false);
    expect(await googleLoginAction({ idToken: "x", nonce: NONCE })).toEqual({
      error: "Terlalu banyak.",
    });
    mocks.allow.mockResolvedValue(true);
    const baru = await idToken("pendaftar-baru@contoh.test");
    expect(await googleLoginAction({ idToken: baru, nonce: NONCE })).toEqual({
      error: expect.stringMatching(/kode kos/i),
    });
    expect(
      await googleLoginAction({ idToken: baru, nonce: NONCE, orgSlug: "kos-tidak-ada" }),
    ).toEqual({ error: expect.stringMatching(/tidak ditemukan/) });
  });
});
