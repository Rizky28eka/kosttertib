import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { loginAction } from "./actions";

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
  return (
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
      <p>
        <Link href="/forgot">Lupa kata sandi?</Link>
      </p>
      <p>
        <Link href="/register">Daftar sebagai pemilik kos baru</Link>
      </p>
    </AuthShell>
  );
}
