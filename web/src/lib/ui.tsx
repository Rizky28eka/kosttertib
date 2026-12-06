import { formatRupiah } from "@kosttertib/shared";

export function ErrorBanner({ message }: { message?: string }) {
  return message ? (
    <p className="err" role="alert">
      {message}
    </p>
  ) : null;
}

export const rp = formatRupiah;

export function Badge({
  tone = "",
  children,
}: {
  tone?: "ok" | "bad" | "warn" | "";
  children: React.ReactNode;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="muted">{children}</p>;
}
