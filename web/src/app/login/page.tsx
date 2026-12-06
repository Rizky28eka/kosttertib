import Link from "next/link";
import { loginAction } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  return (
    <main className="narrow">
      <h1>Masuk ke KostTertib</h1>
      {e && (
        <p className="err" role="alert">
          {e}
        </p>
      )}
      <form action={loginAction} className="card" style={{ display: "grid", gap: 12 }}>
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
        <Link href="/register">Daftar sebagai pemilik kos baru</Link>
      </p>
    </main>
  );
}
