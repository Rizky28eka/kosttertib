import Link from "next/link";

/**
 * Kerangka halaman masuk dan daftar: formulir di kiri, panel berwarna di kanan dengan tangkapan layar
 * aplikasi yang sebenarnya (data demo fiktif). Panel disembunyikan di layar sempit.
 */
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
          <span className="auth-mark" aria-hidden="true" />
          KostTertib
        </Link>
        <div className="auth-body">
          <h1>{title}</h1>
          <p className="muted">{intro}</p>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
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
  );
}

const icon = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const MailIcon = () => (
  <svg {...icon}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

export const LockIcon = () => (
  <svg {...icon}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

/** Kolom isian dengan ikon di kiri, seperti pada referensi desain. */
export function IconField({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: () => React.ReactElement;
  children: React.ReactNode;
}) {
  return (
    <label>
      {label}
      <span className="icon-field">
        <Icon />
        {children}
      </span>
    </label>
  );
}
