import Link from "next/link";
import { registerAction } from "./actions";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  return (
    <main className="narrow">
      <h1>Daftarkan kos Anda</h1>
      {e && (
        <p className="err" role="alert">
          {e}
        </p>
      )}
      <form action={registerAction} className="card" style={{ display: "grid", gap: 12 }}>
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
    </main>
  );
}
