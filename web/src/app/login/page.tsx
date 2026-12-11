import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, IconField, LockIcon, MailIcon } from "@/components/AuthShell";
import { env } from "@/server/env";
import { DemoNotice } from "@/components/DemoNotice";
import { getSocialVerifier } from "@/server/integrations/social";
import { GoogleSignIn } from "@/components/GoogleSignIn";
import { FacebookComingSoon, GoogleNotConfigured } from "@/components/SocialButtons";
import { demoLoginAction, googleLoginAction, loginAction } from "./actions";

const DEMO_ROLES = [
  ["owner", "Pemilik"],
  ["manager", "Pengelola"],
  ["technician", "Teknisi"],
  ["tenant", "Penghuni"],
] as const;

export const metadata: Metadata = {
  title: "Masuk",
  robots: { index: false, follow: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string }>;
}) {
  const { e, ok } = await searchParams;
  const googleClientId = getSocialVerifier().enabled("google")
    ? env().GOOGLE_CLIENT_IDS.split(",")[0]!.trim()
    : null;
  return (
    <>
      <DemoNotice />
      <AuthShell
        title="Masuk ke KostTertib"
        intro="Lanjutkan mengelola kos Anda."
        error={e}
        success={ok ? "Kata sandi sudah diganti. Silakan masuk." : undefined}
      >
        <form action={loginAction} className="auth-fields">
          <IconField label="Email" icon={MailIcon}>
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="Masukkan email"
            />
          </IconField>
          <IconField label="Kata sandi" icon={LockIcon}>
            <input name="password" type="password" required autoComplete="current-password" />
          </IconField>
          <div className="auth-row">
            <Link href="/forgot">Lupa kata sandi?</Link>
          </div>
          <button type="submit">Masuk</button>
        </form>
        <p className="auth-or">atau</p>
        <div className="social">
          {googleClientId ? (
            <GoogleSignIn clientId={googleClientId} signIn={googleLoginAction} />
          ) : (
            env().GOOGLE_SIGNIN_ENABLED && <GoogleNotConfigured />
          )}
          <FacebookComingSoon />
        </div>
        <p className="muted">
          Masuk dengan Google hanya untuk penghuni dan calon penghuni. Pemilik dan staf memakai
          email dan kata sandi.
        </p>
        {env().DEMO_MODE && (
          <form action={demoLoginAction} className="card">
            <h2>Coba demo</h2>
            <p className="muted">Masuk tanpa kata sandi dengan data contoh. Pilih perannya:</p>
            {DEMO_ROLES.map(([role, label]) => (
              <button key={role} type="submit" name="role" value={role} className="secondary">
                {label}
              </button>
            ))}
          </form>
        )}
        <p className="auth-alt">
          <Link href="/register">Daftar sebagai pemilik kos baru</Link>
        </p>
      </AuthShell>
    </>
  );
}
