import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { createAnnouncement, deleteAnnouncement } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmForm } from "@/components/app/confirm-form";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Page, PageHeader } from "@/components/app/page-header";
import { Textarea } from "@/components/ui/textarea";

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const items = await trpc.announcements.list();
  const manage = can(user.role, "announcement.manage");
  return (
    <Page>
      <PageHeader
        title="Pengumuman dan aturan kos"
        description="Informasi untuk semua penghuni."
        actions={
          <>
            {manage && (
              <FormDialog
                trigger="Terbitkan pengumuman"
                title="Terbitkan pengumuman"
                description="Tampil di dasbor semua penghuni."
              >
                <form action={createAnnouncement} className="grid gap-4">
                  <Field>
                    Jenis
                    <NativeSelect name="kind">
                      <NativeSelectOption value="announcement">Pengumuman</NativeSelectOption>
                      <NativeSelectOption value="rule">Aturan kos</NativeSelectOption>
                    </NativeSelect>
                  </Field>
                  <Field>
                    Judul
                    <Input name="title" required minLength={3} />
                  </Field>
                  <Field>
                    Isi
                    <Textarea name="body" required rows={3} />
                  </Field>
                  <Field className="flex items-center gap-2 font-normal">
                    <Checkbox name="pinned" />
                    Sematkan di bagian atas
                  </Field>
                  <Button type="submit">Terbitkan</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {items.length === 0 ? (
        <EmptyState>Belum ada pengumuman.</EmptyState>
      ) : (
        items.map((a) => (
          <Card key={a.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {a.title}
                <StatusBadge>{a.kind === "rule" ? "Aturan" : "Pengumuman"}</StatusBadge>
                {a.pinned && <StatusBadge tone="ok">Disematkan</StatusBadge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="m-0 text-sm whitespace-pre-wrap">{a.body}</p>
              {manage && (
                <div>
                  <ConfirmForm
                    action={deleteAnnouncement}
                    fields={{ id: a.id }}
                    trigger="Hapus"
                    title="Hapus pengumuman ini?"
                    description="Pengumuman akan hilang dari semua penghuni. Tindakan ini tidak bisa dibatalkan."
                  />
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </Page>
  );
}
