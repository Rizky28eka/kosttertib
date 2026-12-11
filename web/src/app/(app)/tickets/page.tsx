import {
  can,
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABEL,
  TICKET_STATUS_LABEL,
  TICKET_TRANSITIONS,
} from "@kosttertib/shared";
import { api } from "@/lib/session";
import { assignTicket, createTicket, setTicketStatus } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const tickets = await trpc.tickets.list();
  const assign = can(user.role, "ticket.assign");
  const techs = assign
    ? (await trpc.staff.list().catch(() => [])).filter((s) => s.role === "technician" && s.active)
    : [];
  return (
    <Page>
      <PageHeader
        title="Tiket keluhan dan perawatan"
        description="Keluhan penghuni dan pekerjaan perawatan."
        actions={
          <>
            {can(user.role, "ticket.create") && (
              <FormDialog
                trigger="Buat tiket"
                title="Kirim keluhan"
                description="Jelaskan masalahnya; foto membantu teknisi."
              >
                <form action={createTicket} className="grid gap-4" encType="multipart/form-data">
                  <Field>
                    Judul
                    <Input name="title" required minLength={3} maxLength={160} />
                  </Field>
                  <Field>
                    Kategori
                    <NativeSelect name="category">
                      {TICKET_CATEGORIES.map((c) => (
                        <NativeSelectOption key={c} value={c}>
                          {TICKET_CATEGORY_LABEL[c]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Uraian
                    <Textarea name="description" maxLength={2000} rows={2} />
                  </Field>
                  <Field>
                    Foto (opsional)
                    <Input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
                  </Field>
                  <Button type="submit">Kirim keluhan</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {tickets.length === 0 ? (
        <EmptyState>Belum ada tiket.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Judul</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Foto</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="max-w-sm min-w-48 whitespace-normal">
                      <strong>{t.title}</strong>
                      <div className="text-sm text-muted-foreground">{t.description}</div>
                    </TableCell>
                    <TableCell>{TICKET_CATEGORY_LABEL[t.category]}</TableCell>
                    <TableCell>
                      <StatusBadge
                        tone={t.status === "done" ? "ok" : t.status === "in_progress" ? "warn" : ""}
                      >
                        {TICKET_STATUS_LABEL[t.status]}
                      </StatusBadge>
                      {t.assignedTo ? (
                        ""
                      ) : (
                        <div className="text-sm text-muted-foreground">belum ditugaskan</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {t.photoFileId ? (
                        <a
                          href={`/api/files/${t.photoFileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline underline-offset-4"
                        >
                          Lihat
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {assign && techs.length > 0 && t.status !== "done" && (
                          <form action={assignTicket} className="flex min-w-72 items-center gap-2">
                            <input type="hidden" name="id" value={t.id} />
                            <NativeSelect
                              name="technicianId"
                              aria-label="Teknisi"
                              defaultValue={t.assignedTo ?? ""}
                            >
                              {techs.map((s) => (
                                <NativeSelectOption key={s.id} value={s.id}>
                                  {s.name}
                                </NativeSelectOption>
                              ))}
                            </NativeSelect>
                            <Button variant="outline" size="sm" type="submit">
                              Tugaskan
                            </Button>
                          </form>
                        )}
                        {can(user.role, "ticket.updateStatus") &&
                          TICKET_TRANSITIONS[t.status].map((s) => (
                            <form action={setTicketStatus} key={s}>
                              <input type="hidden" name="id" value={t.id} />
                              <input type="hidden" name="status" value={s} />
                              <Button type="submit" size="sm">
                                {s === "in_progress"
                                  ? "Kerjakan"
                                  : s === "done"
                                    ? "Selesai"
                                    : "Buka lagi"}
                              </Button>
                            </form>
                          ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Page>
  );
}
