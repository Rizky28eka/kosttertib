import { createHash } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { env } from "../env";

export type SocialProvider = "google" | "apple";

export type SocialClaims = {
  provider: SocialProvider;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
};

/** Port verifikasi ID token; logika akun tidak tahu dari mana kunci publik berasal. */
export interface SocialVerifier {
  enabled(provider: SocialProvider): boolean;
  verify(provider: SocialProvider, idToken: string, nonce: string): Promise<SocialClaims>;
}

export class SocialTokenError extends Error {}

const ISSUERS: Record<SocialProvider, string[]> = {
  google: ["https://accounts.google.com", "accounts.google.com"],
  apple: ["https://appleid.apple.com"],
};

const JWKS_URL: Record<SocialProvider, string> = {
  google: "https://www.googleapis.com/oauth2/v3/certs",
  apple: "https://appleid.apple.com/auth/keys",
};

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

type ProviderConfig = { enabled: boolean; audiences: string[] };

/**
 * Verifikasi bersama: tanda tangan (kunci penyedia), iss, aud (ID klien milik kita), exp, dan nonce.
 * Apple menyimpan nonce dalam bentuk SHA-256, jadi keduanya diterima bila cocok dengan nonce mentah.
 */
export function createSocialVerifier(
  config: Record<SocialProvider, ProviderConfig>,
  keys: (p: SocialProvider) => JWTVerifyGetKey,
  now: () => Date = () => new Date(),
): SocialVerifier {
  return {
    enabled: (p) => config[p].enabled && config[p].audiences.length > 0,
    async verify(provider, idToken, nonce) {
      const cfg = config[provider];
      if (!cfg.enabled || cfg.audiences.length === 0)
        throw new SocialTokenError("Penyedia masuk ini tidak aktif");
      let payload;
      try {
        ({ payload } = await jwtVerify(idToken, keys(provider), {
          issuer: ISSUERS[provider],
          audience: cfg.audiences,
          currentDate: now(),
          algorithms: ["RS256", "ES256"],
        }));
      } catch {
        throw new SocialTokenError("Token masuk tidak sah");
      }
      const tokenNonce = payload.nonce;
      if (!nonce || (tokenNonce !== nonce && tokenNonce !== sha256(nonce)))
        throw new SocialTokenError("Token masuk tidak sah");
      if (!payload.sub) throw new SocialTokenError("Token masuk tidak sah");
      const email = typeof payload.email === "string" ? payload.email.toLowerCase() : null;
      const verified = payload.email_verified === true || payload.email_verified === "true";
      return {
        provider,
        subject: payload.sub,
        email,
        emailVerified: !!email && verified,
        name: typeof payload.name === "string" ? payload.name : null,
      };
    },
  };
}

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

let current: SocialVerifier | null = null;

/** Adaptor nyata: kunci publik diambil dari penyedia. Belum pernah dicoba dengan ID klien nyata. */
export function getSocialVerifier(): SocialVerifier {
  if (current) return current;
  const e = env();
  const remote = {
    google: createRemoteJWKSet(new URL(JWKS_URL.google)),
    apple: createRemoteJWKSet(new URL(JWKS_URL.apple)),
  };
  current = createSocialVerifier(
    {
      google: { enabled: e.GOOGLE_SIGNIN_ENABLED, audiences: list(e.GOOGLE_CLIENT_IDS) },
      apple: { enabled: e.APPLE_SIGNIN_ENABLED, audiences: list(e.APPLE_CLIENT_IDS) },
    },
    (p) => remote[p],
  );
  return current;
}

/** Untuk tes: pasang adaptor tiruan (kunci lokal), kembalikan dengan null. */
export function setSocialVerifier(v: SocialVerifier | null) {
  current = v;
}
