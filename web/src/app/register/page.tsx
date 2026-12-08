import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { registerAction } from "./actions";

export const metadata: Metadata = {
  title: "Daftarkan kos Anda",
  description:
    "Buat akun pemilik KostTertib untuk mencatat kamar, penghuni, tagihan, dan keluhan kos Anda.",
  alternates: { canonical: "/register" },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  return (
    <AuthShell
      title="Daftarkan kos Anda"
      intro="Anda akan menjadi pemilik dari kos yang didaftarkan."
      error={e}
    >
      <form action={registerAction} className="auth-fields">
        <label>
          Nama kos / usaha
          <input name="orgName" required minLength={2} />
        </label>
        <label>
          Nama Anda
          <input name="name" required minLength={2} />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          Kata sandi (min. 8, huruf dan angka)
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <button type="submit">Daftar</button>
      </form>
      <p>
        <Link href="/login">Sudah punya akun? Masuk</Link>
      </p>
    </AuthShell>
  );
}
