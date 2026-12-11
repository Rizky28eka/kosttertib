import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ToastMessage } from "@/components/ToastMessage";
import { Toaster } from "@/components/ui/sonner";

export { IconField, LockIcon, MailIcon } from "@/components/AuthFields";

/**
 * Kerangka halaman masuk dan daftar: formulir di kiri, panel berwarna di kanan dengan tangkapan layar
 * aplikasi yang sebenarnya (data demo fiktif). Panel disembunyikan di layar sempit.
 */
export function AuthShell({
  title,
  intro,
  error,
  success,
  children,
}: {
  title: string;
  intro: string;
  error?: string;
  success?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Di luar grid .auth supaya tidak memakan kolom; Toaster lebih dulu agar siap menerima pesan. */}
      <Toaster />
      {error && <ToastMessage key={randomUUID()} type="error" message={error} />}
      {success && <ToastMessage key={randomUUID()} type="success" message={success} />}
      <div className="auth">
        <main className="auth-form">
          <Link href="/" className="auth-logo">
            <span className="auth-mark" aria-hidden="true" />
            KostTertib
          </Link>
          <div className="auth-body">
            <h1>{title}</h1>
            <p className="muted">{intro}</p>
            {children}
          </div>
        </main>
        <aside className="auth-panel" aria-hidden="true">
          <p className="auth-panel-title">
            Tagihan, kontrak, dan keluhan penghuni dalam satu tempat.
          </p>
          {/* Tangkapan layar asli aplikasi dengan data demo fiktif; dekoratif, jadi alt kosong. */}
          <img className="auth-mock" src="/auth-dasbor.jpg" alt="" width={1600} height={1000} />
        </aside>
      </div>
    </>
  );
}
