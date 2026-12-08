import Link from "next/link";
import { Photo } from "./Photo";

/** Kerangka halaman masuk dan daftar: formulir di tengah, foto sebagai latar. */
export function AuthShell({
  title,
  intro,
  error,
  children,
}: {
  title: string;
  intro: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="auth">
      <main className="auth-form">
        <Link href="/" className="auth-logo">
          KostTertib
        </Link>
        <h1>{title}</h1>
        <p className="muted">{intro}</p>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {children}
      </main>
      <div className="auth-photo" aria-hidden="true">
        <Photo name="hero" ratio={16 / 10} alt="" sizes="100vw" />
      </div>
    </div>
  );
}
