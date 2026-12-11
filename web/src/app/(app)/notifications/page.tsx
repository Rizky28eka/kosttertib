import { NOTIFICATION_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { markAllRead, markRead, setPreference } from "./actions";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { Page, PageHeader } from "@/components/app/page-header";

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
    <Page>
      <PageHeader
        title="Notifikasi"
        description="Pembayaran, tiket, dan pengumuman yang menyangkut Anda."
        actions={
          unread > 0 && (
            <form action={markAllRead}>
              <Button variant="outline" type="submit">
                Tandai semua terbaca ({unread})
              </Button>
            </form>
          )
        }
      />
      <ErrorNotice message={e} />
      {items.length === 0 ? (
        <EmptyState>Belum ada notifikasi.</EmptyState>
      ) : (
        items.map((n) => (
          <Card key={n.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {n.title}
                {!n.readAt && <StatusBadge tone="warn">Baru</StatusBadge>}
              </CardTitle>
              <CardDescription>
                {n.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="m-0 text-sm">{n.body}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href={n.link}>Buka</Link>
                </Button>
                {!n.readAt && (
                  <form action={markRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <Button variant="outline" size="sm" type="submit">
                      Tandai terbaca
                    </Button>
                  </form>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      )}
      <Card>
        <CardHeader>
          <CardTitle>Preferensi</CardTitle>
          <CardDescription>
            Push dan email hanya terkirim bila layanannya sudah diaktifkan oleh pengelola sistem.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {preferences.map((p) => (
            <form
              key={p.type}
              action={setPreference}
              className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 first:pt-0 last:pb-0"
            >
              <input type="hidden" name="type" value={p.type} />
              <strong className="min-w-40 text-sm">{NOTIFICATION_LABEL[p.type]}</strong>
              {CHANNELS.map(([key, label]) => (
                <Field key={key} className="flex items-center gap-2 font-normal">
                  <Checkbox name={key} defaultChecked={p[key]} />
                  {label}
                </Field>
              ))}
              <Button variant="outline" size="sm" type="submit" className="ml-auto">
                Simpan
              </Button>
            </form>
          ))}
        </CardContent>
      </Card>
    </Page>
  );
}
