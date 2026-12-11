import { can, periodSchema } from "@kosttertib/shared";
import { currentPeriod } from "@/server/services/invoicing";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { createExpense, deleteExpense } from "../finance-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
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

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; period?: string }>;
}) {
  const sp = await searchParams;
  const period = periodSchema.safeParse(sp.period).success ? sp.period! : currentPeriod();
  const { user, trpc } = await api(["owner", "manager"]);
  const [properties, rooms, expenses] = await Promise.all([
    trpc.properties.list(),
    trpc.rooms.list(),
    trpc.expenses.list(),
  ]);
  const report = can(user.role, "report.read") ? await trpc.reports.profitByRoom({ period }) : null;
  const roomNo = new Map(rooms.map((r) => [r.id, r.number]));
  const propName = new Map(properties.map((p) => [p.id, p.name]));
  return (
    <Page>
      <PageHeader
        title="Pengeluaran dan laba"
        description="Biaya operasional dan laba per kamar."
        actions={
          <>
            {properties.length > 0 && (
              <FormDialog
                trigger="Catat pengeluaran"
                title="Catat pengeluaran"
                description="Biaya kamar atau biaya bersama properti."
              >
                <form action={createExpense} className="grid gap-4">
                  <Field>
                    Properti
                    <NativeSelect name="propertyId" required>
                      {properties.map((p) => (
                        <NativeSelectOption key={p.id} value={p.id}>
                          {p.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Kamar (kosongkan untuk biaya bersama)
                    <NativeSelect name="roomId">
                      <NativeSelectOption value="">Biaya bersama properti</NativeSelectOption>
                      {rooms.map((r) => (
                        <NativeSelectOption key={r.id} value={r.id}>
                          {r.number}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Kategori
                    <Input
                      name="category"
                      minLength={2}
                      maxLength={60}
                      placeholder="Perbaikan"
                      required
                    />
                  </Field>
                  <Field>
                    Nominal (Rp)
                    <Input name="amount" type="number" min={1} required />
                  </Field>
                  <Field>
                    Tanggal
                    <Input name="spentOn" type="date" required />
                  </Field>
                  <Field>
                    Catatan
                    <Input name="note" maxLength={300} />
                  </Field>
                  <Button type="submit">Catat pengeluaran</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={sp.e} />

      {report && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-semibold">Laba per kamar</h2>
            <form className="flex items-end gap-2" method="get">
              <Field>
                Periode
                <Input name="period" type="month" defaultValue={period} />
              </Field>
              <Button type="submit" variant="outline">
                Tampilkan
              </Button>
            </form>
          </div>
          <p className="text-sm text-muted-foreground">
            Pemasukan = pembayaran terkonfirmasi untuk tagihan periode ini. Biaya bersama dibagi
            rata ke semua kamar di properti yang sama.
          </p>
          <Card className="py-2">
            <CardContent className="px-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kamar</TableHead>
                    <TableHead className="text-right">Pemasukan</TableHead>
                    <TableHead className="text-right">Biaya kamar</TableHead>
                    <TableHead className="text-right">Bagian biaya bersama</TableHead>
                    <TableHead className="text-right">Laba</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.map((r) => (
                    <TableRow key={r.roomId}>
                      <TableCell>{r.number}</TableCell>
                      <TableCell className="text-right">{rp(r.revenue)}</TableCell>
                      <TableCell className="text-right">{rp(r.directExpenses)}</TableCell>
                      <TableCell className="text-right">{rp(r.sharedExpenses)}</TableCell>
                      <TableCell className="text-right">{rp(r.profit)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableHead>Total</TableHead>
                    <TableHead className="text-right">{rp(report.totals.revenue)}</TableHead>
                    <TableHead colSpan={2} className="text-right">
                      {rp(report.totals.expenses)}
                    </TableHead>
                    <TableHead className="text-right">{rp(report.totals.profit)}</TableHead>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      <h2 className="text-lg font-semibold">Daftar pengeluaran</h2>
      {expenses.length === 0 ? (
        <EmptyState>Belum ada pengeluaran.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Properti</TableHead>
                  <TableHead>Kamar</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((x) => (
                  <TableRow key={x.id}>
                    <TableCell>{x.spentOn}</TableCell>
                    <TableCell>{propName.get(x.propertyId) ?? "-"}</TableCell>
                    <TableCell>{x.roomId ? (roomNo.get(x.roomId) ?? "-") : "Bersama"}</TableCell>
                    <TableCell>{x.category}</TableCell>
                    <TableCell className="text-right">{rp(x.amount)}</TableCell>
                    <TableCell>
                      <ConfirmForm
                        action={deleteExpense}
                        fields={{ id: x.id }}
                        trigger="Hapus"
                        title="Hapus pengeluaran ini?"
                        description={`${x.category} (${rp(x.amount)}) akan dihapus dari buku kas dan laporan laba.`}
                      />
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
