import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { currentPeriod } from "@/server/services/invoicing";
import { rp } from "@/lib/ui";
import { generateInvoices } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const invoices = await trpc.invoices.list();
  return (
    <Page>
      <PageHeader
        title={can(user.role, "invoice.generate") ? "Tagihan" : "Tagihan saya"}
        description="Rincian sewa, utilitas, dan status pembayaran."
        actions={
          <>
            {can(user.role, "invoice.generate") && (
              <FormDialog
                trigger="Buat tagihan"
                title="Buat tagihan bulanan"
                description="Aman dijalankan berulang: satu kamar hanya mendapat satu tagihan per bulan."
              >
                <form action={generateInvoices} className="grid gap-4">
                  <Field>
                    Periode (YYYY-MM)
                    <Input
                      name="period"
                      defaultValue={currentPeriod()}
                      pattern="\d{4}-\d{2}"
                      required
                    />
                  </Field>
                  <Button type="submit">Buat tagihan</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {invoices.length === 0 ? (
        <EmptyState>Belum ada tagihan.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Kamar</TableHead>
                  <TableHead>Penghuni</TableHead>
                  <TableHead className="text-right">Sewa</TableHead>
                  <TableHead className="text-right">Listrik</TableHead>
                  <TableHead className="text-right">Air</TableHead>
                  <TableHead className="text-right">Internet</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Jatuh tempo</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map(({ invoice: i, roomNumber, tenantName }) => (
                  <TableRow key={i.id}>
                    <TableCell>{i.period}</TableCell>
                    <TableCell>{roomNumber}</TableCell>
                    <TableCell>{tenantName}</TableCell>
                    <TableCell className="text-right">{rp(i.rent)}</TableCell>
                    <TableCell className="text-right">{rp(i.electricity)}</TableCell>
                    <TableCell className="text-right">{rp(i.water)}</TableCell>
                    <TableCell className="text-right">{rp(i.internet)}</TableCell>
                    <TableCell className="text-right">
                      <strong>{rp(i.total)}</strong>
                    </TableCell>
                    <TableCell>{i.dueDate}</TableCell>
                    <TableCell>
                      <StatusBadge tone={i.status === "paid" ? "ok" : "warn"}>
                        {i.status === "paid"
                          ? "Lunas"
                          : i.status === "unpaid"
                            ? "Belum bayar"
                            : "Batal"}
                      </StatusBadge>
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
