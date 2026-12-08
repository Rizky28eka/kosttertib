import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { joinAction } from "./actions";

// Dibuka lewat tautan undangan dari pengelola; tidak untuk mesin pencari.
export const metadata: Metadata = {
  title: "Daftar sebagai calon penghuni",
  robots: { index: false, follow: false },
};

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; kos?: string }>;
}) {
  const { e, kos } = await searchParams;
  return (
    <AuthShell
      title="Daftar sebagai calon penghuni"
      intro="Masukkan kode kos dari pengelola untuk melihat dan memesan kamar kosong."
      error={e}
    >
      <form action={joinAction} className="auth-fields">
        <label>
          Kode kos
          <input name="orgSlug" required minLength={2} maxLength={60} defaultValue={kos} />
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
