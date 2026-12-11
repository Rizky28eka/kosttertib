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

/** Kolom isian dengan ikon di kiri. Terpisah dari AuthShell agar bisa dipakai komponen klien. */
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
