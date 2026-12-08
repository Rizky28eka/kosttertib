import Link from "next/link";
import { NOTIFICATION_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner } from "@/lib/ui";
import { markAllRead, markRead, setPreference } from "./actions";

const CHANNELS = [
  ["inApp", "Di aplikasi"],
  ["push", "Push"],
  ["email", "Email"],
] as const;

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { trpc } = await api();
  const { items, unread } = await trpc.notifications.list();
  const preferences = await trpc.notifications.preferences();
  return (
    <>
      <h1>Notifikasi</h1>
      <ErrorBanner message={e} />
      {unread > 0 && (
        <form action={markAllRead}>
          <button type="submit" className="secondary">
            Tandai semua terbaca ({unread})
          </button>
        </form>
      )}
      {items.length === 0 ? (
        <Empty>Belum ada notifikasi.</Empty>
      ) : (
        items.map((n) => (
          <div key={n.id} className="card">
            {!n.readAt && <Badge tone="warn">Baru</Badge>}
            <h2>{n.title}</h2>
            <p>{n.body}</p>
            <p className="muted">
              {n.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
            </p>
            <div className="row-actions">
              <Link href={n.link}>Buka</Link>
              {!n.readAt && (
                <form action={markRead}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="secondary">
                    Tandai terbaca
                  </button>
                </form>
              )}
            </div>
          </div>
        ))
      )}
      <h2>Preferensi</h2>
      <p className="muted">
        Push dan email hanya terkirim bila layanannya sudah diaktifkan oleh pengelola sistem.
      </p>
      {preferences.map((p) => (
        <form key={p.type} action={setPreference} className="row-actions">
          <input type="hidden" name="type" value={p.type} />
          <strong>{NOTIFICATION_LABEL[p.type]}</strong>
          {CHANNELS.map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" name={key} defaultChecked={p[key]} /> {label}
            </label>
          ))}
          <button type="submit" className="secondary">
            Simpan
          </button>
        </form>
      ))}
    </>
  );
}
