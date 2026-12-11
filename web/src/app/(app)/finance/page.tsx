import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import {
  requestAdjustment,
  reviewAdjustment,
  runLateFees,
  updateSettings,
} from "../finance-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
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

const KIND = { waive_late_fee: "Hapus denda", discount: "Potongan" } as const;
const STATUS = { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak" } as const;

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const settings = can(user.role, "settings.manage") ? await trpc.settings.get() : null;
  const canRequest = can(user.role, "adjustment.request");
  const unpaid = canRequest ? await trpc.invoices.list({ status: "unpaid" }) : [];
  const adjustments = can(user.role, "adjustment.review") ? await trpc.adjustments.list() : null;
  return (
    <Page>
      <PageHeader
        title="Denda dan keringanan"
        description="Aturan denda, tarif utilitas, dan persetujuan keringanan."
      />
      <ErrorNotice message={e} />

      {settings && (
        <Card>
          <CardHeader>
            <CardTitle>Aturan denda dan tarif</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={updateSettings} className="grid gap-4 sm:grid-cols-2">
              <Field>
                Denda per hari terlambat (Rp)
                <Input
                  name="lateFeePerDay"
                  type="number"
                  min={0}
                  defaultValue={settings.lateFeePerDay}
                />
              </Field>
              <Field>
                Batas denda per tagihan (Rp)
                <Input name="lateFeeCap" type="number" min={0} defaultValue={settings.lateFeeCap} />
              </Field>
              <Field>
                Tarif listrik per kWh (Rp)
                <Input
                  name="electricityRate"
                  type="number"
                  min={0}
                  defaultValue={settings.electricityRate}
                />
              </Field>
              <Field>
                Tarif air per m³ (Rp)
                <Input name="waterRate" type="number" min={0} defaultValue={settings.waterRate} />
              </Field>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                Simpan aturan
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {can(user.role, "invoice.generate") && (
        <Card>
          <CardHeader>
            <CardTitle>Hitung denda</CardTitle>
            <CardDescription>
              Denda dihitung otomatis setiap hari pukul 09.00 WIB. Tombol ini menjalankannya
              sekarang; hasilnya sama bila dijalankan berulang pada hari yang sama.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={runLateFees}>
              <Button type="submit">Hitung denda sekarang</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {canRequest && unpaid.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Ajukan keringanan</CardTitle>
            <CardDescription>Pengajuan berlaku setelah disetujui pemilik.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={requestAdjustment} className="grid gap-4 sm:grid-cols-2">
              <Field>
                Tagihan
                <NativeSelect name="invoiceId" required>
                  {unpaid.map(({ invoice: i, roomNumber, tenantName }) => (
                    <NativeSelectOption key={i.id} value={i.id}>
                      {i.period} kamar {roomNumber} {tenantName} (denda {rp(i.lateFee)}, total{" "}
                      {rp(i.total)})
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                Jenis
                <NativeSelect name="kind">
                  <NativeSelectOption value="waive_late_fee">Hapus denda</NativeSelectOption>
                  <NativeSelectOption value="discount">Potongan</NativeSelectOption>
                </NativeSelect>
              </Field>
              <Field>
                Nominal (Rp)
                <Input name="amount" type="number" min={1} required />
              </Field>
              <Field>
                Alasan
                <Input name="reason" minLength={5} maxLength={300} required />
              </Field>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                Ajukan
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {adjustments && (
        <>
          <h2 className="text-lg font-semibold">Pengajuan keringanan</h2>
          {adjustments.length === 0 ? (
            <EmptyState>Belum ada pengajuan.</EmptyState>
          ) : (
            <Card className="py-2">
              <CardContent className="px-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead>Nominal</TableHead>
                      <TableHead>Alasan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adjustments.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{a.createdAt.toLocaleDateString("id-ID")}</TableCell>
                        <TableCell>{KIND[a.kind]}</TableCell>
                        <TableCell>{rp(a.amount)}</TableCell>
                        <TableCell>{a.reason}</TableCell>
                        <TableCell>
                          <StatusBadge
                            tone={
                              a.status === "approved"
                                ? "ok"
                                : a.status === "rejected"
                                  ? "bad"
                                  : "warn"
                            }
                          >
                            {STATUS[a.status]}
                          </StatusBadge>
                        </TableCell>
                        <TableCell>
                          {a.status === "pending" && (
                            <div className="flex flex-wrap gap-2">
                              {(["approve", "reject"] as const).map((d) => (
                                <form key={d} action={reviewAdjustment}>
                                  <input type="hidden" name="id" value={a.id} />
                                  <input type="hidden" name="decision" value={d} />
                                  <Button
                                    className={d === "reject" ? "danger" : undefined}
                                    type="submit"
                                  >
                                    {d === "approve" ? "Setujui" : "Tolak"}
                                  </Button>
                                </form>
                              ))}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
