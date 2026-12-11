import { can } from "@kosttertib/shared";
import { VA_BANKS } from "@/server/integrations/midtrans";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { reviewPayment, submitPayment } from "../actions";
import { createQris, createVa, simulateQris } from "./qris";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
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

const LABEL = { pending: "Menunggu", confirmed: "Terkonfirmasi", rejected: "Ditolak" } as const;

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    e?: string;
    qris?: string;
    kode?: string;
    bank?: string;
    until?: string;
  }>;
}) {
  const { e, qris, kode, bank, until } = await searchParams;
  const { user, trpc } = await api();
  const payments = await trpc.payments.list();
  const unpaid = can(user.role, "payment.submit")
    ? await trpc.invoices.list({ status: "unpaid" })
    : [];
  const review = can(user.role, "payment.review");
  // Gambar QR untuk penyedia nyata belum dibuat; antarmuka ini hanya untuk simulasi.
  const simulation =
    can(user.role, "payment.submit") && (await trpc.payments.onlineMode()) === "simulation";
  return (
    <Page>
      <PageHeader
        title="Pembayaran"
        description="Bukti pembayaran, verifikasi, dan pelunasan tagihan."
        actions={
          <>
            {unpaid.length > 0 && (
              <FormDialog
                trigger="Kirim pembayaran"
                title="Kirim pembayaran"
                description="Unggah bukti transfer. Pengelola akan memeriksanya."
              >
                <form action={submitPayment} className="grid gap-4" encType="multipart/form-data">
                  <Field>
                    Tagihan
                    <NativeSelect name="invoiceId" required>
                      {unpaid.map(({ invoice: i, roomNumber }) => (
                        <NativeSelectOption key={i.id} value={i.id}>
                          {i.period} kamar {roomNumber} ({rp(i.total)})
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Nominal (Rp)
                    <Input name="amount" type="number" min={1} required />
                  </Field>
                  <Field>
                    Cara
                    <NativeSelect name="method">
                      <NativeSelectOption value="transfer">
                        Transfer (wajib bukti)
                      </NativeSelectOption>
                      {user.role === "manager" && (
                        <NativeSelectOption value="cash">Tunai</NativeSelectOption>
                      )}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Bukti (JPG/PNG/PDF, maks 5 MB)
                    <Input
                      name="proof"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                    />
                  </Field>
                  <Field>
                    Catatan
                    <Input name="note" maxLength={300} />
                  </Field>
                  <Button type="submit">Kirim pembayaran</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {simulation && qris && (
        <Card>
          <CardHeader>
            <CardTitle>
              {bank ? `Virtual account ${bank.toUpperCase()} simulasi` : "QRIS simulasi"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={simulateQris} className="grid gap-3">
              <p className="m-0 text-sm text-muted-foreground">
                Bukan kode pembayaran sungguhan. Tidak ada uang yang berpindah.
              </p>
              <p>
                <code className="block rounded-md bg-muted px-3 py-2 font-mono text-sm break-all">
                  {kode}
                </code>
              </p>
              {until && (
                <p>
                  Berlaku sampai{" "}
                  {new Date(until).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB
                </p>
              )}
              <input type="hidden" name="id" value={qris} />
              <Button type="submit">Simulasikan pembayaran berhasil</Button>
            </form>
          </CardContent>
        </Card>
      )}
      {simulation && unpaid.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Bayar online (simulasi)</CardTitle>
            <CardDescription>
              Tidak ada uang yang berpindah. Untuk mencoba alur QRIS dan virtual account.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <form action={createQris} className="grid gap-4 ">
              <Field>
                Bayar dengan QRIS (simulasi)
                <NativeSelect name="invoiceId" required>
                  {unpaid.map(({ invoice: i, roomNumber }) => (
                    <NativeSelectOption key={i.id} value={i.id}>
                      {i.period} kamar {roomNumber}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Button type="submit">Buat kode QRIS</Button>
            </form>
            <form action={createVa} className="grid gap-4 ">
              <Field>
                Bayar dengan virtual account (simulasi)
                <NativeSelect name="invoiceId" required>
                  {unpaid.map(({ invoice: i, roomNumber }) => (
                    <NativeSelectOption key={i.id} value={i.id}>
                      {i.period} kamar {roomNumber}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                Bank
                <NativeSelect name="bank">
                  {VA_BANKS.map((b) => (
                    <NativeSelectOption key={b} value={b}>
                      {b.toUpperCase()}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Button type="submit">Buat nomor VA</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {payments.length === 0 ? (
        <EmptyState>Belum ada pembayaran.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead>Kamar</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead>Bukti</TableHead>
                  <TableHead>Status</TableHead>
                  {review && <TableHead>Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map(({ payment: p, period, roomNumber }) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.createdAt.toLocaleDateString("id-ID")}</TableCell>
                    <TableCell>{period}</TableCell>
                    <TableCell>{roomNumber}</TableCell>
                    <TableCell className="text-right">
                      {rp(p.amount)} {p.autoMatched && <StatusBadge tone="ok">cocok</StatusBadge>}
                    </TableCell>
                    <TableCell>
                      {p.proofFileId ? (
                        <a
                          href={`/api/files/${p.proofFileId}`}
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
                      <StatusBadge
                        tone={
                          p.status === "confirmed" ? "ok" : p.status === "rejected" ? "bad" : "warn"
                        }
                      >
                        {LABEL[p.status]}
                      </StatusBadge>
                    </TableCell>
                    {review && (
                      <TableCell>
                        {p.status === "pending" && (
                          <div className="flex flex-wrap gap-2">
                            <form action={reviewPayment}>
                              <input type="hidden" name="id" value={p.id} />
                              <input type="hidden" name="decision" value="confirm" />
                              <Button type="submit" size="sm">
                                Konfirmasi
                              </Button>
                            </form>
                            <ConfirmForm
                              action={reviewPayment}
                              fields={{ id: p.id, decision: "reject" }}
                              trigger="Tolak"
                              title="Tolak pembayaran ini?"
                              description="Penghuni akan melihat alasan penolakan."
                            >
                              <Field>
                                Alasan penolakan
                                <Input name="note" required />
                              </Field>
                            </ConfirmForm>
                          </div>
                        )}
                      </TableCell>
                    )}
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
