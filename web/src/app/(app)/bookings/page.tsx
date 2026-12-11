import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import {
  cancelBooking,
  confirmDp,
  convertBooking,
  createBooking,
  joinWaitlist,
  leaveWaitlist,
  offerRoom,
  setPriority,
  saveBookingSettings,
} from "./actions";
import { Link2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

const STATUS = {
  pending_dp: ["Menunggu uang muka", "warn"],
  confirmed: ["Uang muka diterima", "ok"],
  expired: ["Kedaluwarsa", ""],
  cancelled: ["Dibatalkan", ""],
  converted: ["Menjadi kontrak", "ok"],
} as const;

const when = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "prospect"]);
  const manage = can(user.role, "booking.manage");
  const asking = can(user.role, "booking.request");
  const [bookings, waitlist] = await Promise.all([trpc.bookings.list(), trpc.bookings.waitlist()]);
  const vacant = asking ? await trpc.rooms.list() : [];
  const offerable = manage ? await trpc.rooms.list({ status: "available" }) : [];
  const properties = asking ? await trpc.properties.list() : [];
  const inviteCode = manage ? await trpc.bookings.inviteCode() : null;
  const settings = can(user.role, "settings.manage") ? await trpc.settings.get() : null;
  const open = bookings.some((b) => b.status === "pending_dp" || b.status === "confirmed");

  return (
    <Page>
      <PageHeader
        title={manage ? "Pemesanan dan daftar tunggu" : "Pesan kamar"}
        description="Uang muka, antrean, dan konversi pemesanan menjadi kontrak."
      />
      <ErrorNotice message={e} />

      {inviteCode && (
        <Alert>
          <Link2 />
          <AlertDescription>
            Tautan daftar untuk calon penghuni:{" "}
            <code className="font-mono text-xs">/join?kos={inviteCode}</code>
          </AlertDescription>
        </Alert>
      )}
      {settings && (
        <Card>
          <CardHeader>
            <CardTitle>Aturan pemesanan</CardTitle>
            <CardDescription>Uang muka dan batas waktu bayar untuk calon penghuni.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={saveBookingSettings} className="grid gap-4 sm:grid-cols-2">
              <Field>
                Uang muka pemesanan (Rp)
                <Input name="bookingDp" type="number" min={0} defaultValue={settings.bookingDp} />
              </Field>
              <Field>
                Batas bayar (jam, 1-168)
                <Input
                  name="bookingHoldHours"
                  type="number"
                  min={1}
                  max={168}
                  defaultValue={settings.bookingHoldHours}
                />
              </Field>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                Simpan aturan
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {asking && !open && (
        <Card>
          <CardHeader>
            <CardTitle>Kamar kosong</CardTitle>
          </CardHeader>
          <CardContent>
            {vacant.length === 0 ? (
              <EmptyState>Belum ada kamar kosong. Masuk daftar tunggu di bawah.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kamar</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead className="text-right">Harga/bulan</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vacant.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.number}</TableCell>
                      <TableCell>{r.type}</TableCell>
                      <TableCell className="text-right">{rp(r.priceMonthly)}</TableCell>
                      <TableCell className="text-right">
                        <form action={createBooking}>
                          <input type="hidden" name="roomId" value={r.id} />
                          <Button type="submit" size="sm" aria-label={`Pesan kamar ${r.number}`}>
                            Pesan
                          </Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <h2 className="text-lg font-semibold">{manage ? "Pemesanan" : "Pemesanan saya"}</h2>
      {bookings.length === 0 && <EmptyState>Belum ada pemesanan.</EmptyState>}
      {bookings.map((b) => (
        <Card key={b.id}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Kamar {b.roomNumber}
              {manage && (
                <span className="font-normal">
                  : {b.applicantName} ({b.applicantEmail})
                </span>
              )}
              <StatusBadge tone={STATUS[b.status][1]}>{STATUS[b.status][0]}</StatusBadge>
            </CardTitle>
            <CardDescription>
              Uang muka {rp(b.dpAmount)}
              {b.status === "pending_dp" && `, dibayar sebelum ${when.format(b.expiresAt)} WIB`}
              {b.dpOutcome === "forfeited" && ", hangus karena dibatalkan calon penghuni"}
              {b.dpOutcome === "refund_due" && ", harus dikembalikan kepada calon penghuni"}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {b.status === "confirmed" && (
              <p className="m-0 text-sm text-muted-foreground">
                {manage
                  ? "Bila pihak kos membatalkan, uang muka wajib dikembalikan."
                  : "Bila Anda membatalkan, uang muka hangus."}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {manage && b.status === "pending_dp" && (
                <form action={confirmDp}>
                  <input type="hidden" name="id" value={b.id} />
                  <Button type="submit">Tandai uang muka diterima</Button>
                </form>
              )}
              {manage && b.status === "confirmed" && (
                <FormDialog
                  trigger="Jadikan kontrak"
                  title={`Kontrak kamar ${b.roomNumber}`}
                  description="Atur masa sewa dan deposit. Uang muka mengisi awal deposit."
                >
                  <form action={convertBooking} className="grid gap-4 sm:grid-cols-2">
                    <input type="hidden" name="id" value={b.id} />
                    <Field>
                      Mulai
                      <Input name="startDate" type="date" required />
                    </Field>
                    <Field>
                      Berakhir
                      <Input name="endDate" type="date" required />
                    </Field>
                    <Field>
                      Jatuh tempo tgl (1-28)
                      <Input name="dueDay" type="number" min={1} max={28} defaultValue={5} />
                    </Field>
                    <Field>
                      Deposit (Rp)
                      <Input name="deposit" type="number" min={0} defaultValue={b.dpAmount} />
                    </Field>
                    <Button type="submit" className="sm:col-span-2">
                      Jadikan kontrak
                    </Button>
                  </form>
                </FormDialog>
              )}
              {(b.status === "pending_dp" || b.status === "confirmed") && (
                <ConfirmForm
                  action={cancelBooking}
                  fields={{ id: b.id }}
                  trigger="Batalkan"
                  size="default"
                  title="Batalkan pemesanan ini?"
                  description={
                    manage
                      ? "Bila uang muka sudah diterima, pihak kos wajib mengembalikannya."
                      : "Bila uang muka sudah dibayar, uang muka hangus."
                  }
                />
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      <h2 className="text-lg font-semibold">Daftar tunggu</h2>
      {asking && (
        <div className="flex flex-wrap gap-2">
          {properties
            .filter((p) => !waitlist.some((w) => w.propertyId === p.id))
            .map((p) => (
              <form key={p.id} action={joinWaitlist}>
                <input type="hidden" name="propertyId" value={p.id} />
                <Button variant="outline" type="submit">
                  Antre di {p.name}
                </Button>
              </form>
            ))}
        </div>
      )}
      {waitlist.length === 0 ? (
        <EmptyState>Daftar tunggu kosong.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Properti</TableHead>
                  <TableHead>Urutan</TableHead>
                  {manage && <TableHead>Pemohon</TableHead>}
                  {manage && <TableHead>Prioritas</TableHead>}
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {waitlist.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>{w.propertyName}</TableCell>
                    <TableCell>
                      {w.position}
                      {w.priority > 0 && ` (prioritas ${w.priority})`}
                    </TableCell>
                    {manage && (
                      <TableCell>
                        {w.applicantName} ({w.applicantEmail})
                      </TableCell>
                    )}
                    {manage && (
                      <TableCell>
                        <form action={setPriority} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={w.id} />
                          <Input
                            name="priority"
                            type="number"
                            min={0}
                            max={10}
                            defaultValue={w.priority}
                            className="w-20"
                            aria-label={`Prioritas ${w.applicantName}`}
                          />
                          <Button variant="outline" size="sm" type="submit">
                            Simpan
                          </Button>
                        </form>
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        {manage && (
                          <form action={offerRoom} className="flex items-center gap-2">
                            <input type="hidden" name="entryId" value={w.id} />
                            <NativeSelect
                              name="roomId"
                              required
                              aria-label={`Kamar untuk ${w.applicantName}`}
                            >
                              {offerable
                                .filter((r) => r.propertyId === w.propertyId)
                                .map((r) => (
                                  <NativeSelectOption key={r.id} value={r.id}>
                                    Kamar {r.number}
                                  </NativeSelectOption>
                                ))}
                            </NativeSelect>
                            <Button size="sm" type="submit">
                              Tawarkan
                            </Button>
                          </form>
                        )}
                        <form action={leaveWaitlist}>
                          <input type="hidden" name="id" value={w.id} />
                          <Button variant="outline" size="sm" type="submit">
                            {manage ? "Hapus" : "Keluar dari antrean"}
                          </Button>
                        </form>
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
