import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, IconField, MailIcon } from "@/components/AuthShell";
import { getMailer } from "@/server/mailer";
import { forgotAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lupa kata sandi", robots: { index: false } };

export default async function ForgotPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; sent?: string }>;
}) {
  const { e, sent } = await searchParams;
  const mail = getMailer().enabled;
  return (
    <AuthShell
      title="Lupa kata sandi"
      intro="Kami kirim tautan untuk membuat kata sandi baru."
      error={e}
    >
      {!mail ? (
        <p role="status">
          Pengiriman email belum diaktifkan. Hubungi pengelola atau pemilik kos Anda.
        </p>
      ) : sent ? (
        <p role="status">
          Bila email itu terdaftar, tautan sudah kami kirim. Periksa juga folder spam. Tautan
          berlaku 1 jam.
        </p>
      ) : (
        <form action={forgotAction} className="auth-fields">
          <IconField label="Email" icon={MailIcon}>
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="Masukkan email"
            />
          </IconField>
          <button type="submit">Kirim tautan</button>
        </form>
      )}
      <p>
        <Link href="/login">Kembali ke halaman masuk</Link>
      </p>
    </AuthShell>
  );
}
