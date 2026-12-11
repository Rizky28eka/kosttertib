import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { env } from "@/server/env";
import { DemoNotice } from "@/components/DemoNotice";
import { getSocialVerifier } from "@/server/integrations/social";
import { GoogleSignIn } from "@/components/GoogleSignIn";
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
      <AuthShell title="Masuk ke KostTertib" intro="Lanjutkan mengelola kos Anda." error={e}>
        {ok && <p role="status">Kata sandi sudah diganti. Silakan masuk.</p>}
        <form action={loginAction} className="auth-fields">
          <label>
            Email
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            Kata sandi
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          <button type="submit">Masuk</button>
        </form>
        {googleClientId && (
          <>
            <p className="muted">atau</p>
            <GoogleSignIn clientId={googleClientId} signIn={googleLoginAction} />
            <p className="muted">
              Masuk dengan Google hanya untuk penghuni dan calon penghuni. Pemilik dan staf memakai
              email dan kata sandi.
            </p>
          </>
        )}
        <p>
          <Link href="/forgot">Lupa kata sandi?</Link>
        </p>
        <p>
          <Link href="/register">Daftar sebagai pemilik kos baru</Link>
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
      </AuthShell>
    </>
  );
}
