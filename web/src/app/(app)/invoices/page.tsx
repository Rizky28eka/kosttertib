import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { currentPeriod } from "@/server/services/invoicing";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { generateInvoices } from "../actions";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const invoices = await trpc.invoices.list();
  return (
    <>
      <h1>{can(user.role, "invoice.generate") ? "Tagihan" : "Tagihan saya"}</h1>
      <ErrorBanner message={e} />
      {can(user.role, "invoice.generate") && (
        <form action={generateInvoices} className="card grid">
          <label>
            Periode (YYYY-MM)
            <input name="period" defaultValue={currentPeriod()} pattern="\d{4}-\d{2}" required />
          </label>
          <button type="submit">Buat tagihan bulan ini</button>
          <p className="muted">
            Aman dijalankan berulang: satu kamar hanya mendapat satu tagihan per bulan.
          </p>
        </form>
      )}
      {invoices.length === 0 ? (
        <Empty>Belum ada tagihan.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Kamar</th>
                <th>Penghuni</th>
                <th>Sewa</th>
                <th>Listrik</th>
                <th>Air</th>
                <th>Internet</th>
                <th>Total</th>
                <th>Jatuh tempo</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map(({ invoice: i, roomNumber, tenantName }) => (
                <tr key={i.id}>
                  <td>{i.period}</td>
                  <td>{roomNumber}</td>
                  <td>{tenantName}</td>
                  <td>{rp(i.rent)}</td>
                  <td>{rp(i.electricity)}</td>
                  <td>{rp(i.water)}</td>
                  <td>{rp(i.internet)}</td>
                  <td>
                    <strong>{rp(i.total)}</strong>
                  </td>
                  <td>{i.dueDate}</td>
                  <td>
                    <Badge tone={i.status === "paid" ? "ok" : "warn"}>
                      {i.status === "paid"
                        ? "Lunas"
                        : i.status === "unpaid"
                          ? "Belum bayar"
                          : "Batal"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
