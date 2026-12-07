import { can, periodSchema } from "@kosttertib/shared";
import { currentPeriod } from "@/server/services/invoicing";
import { api } from "@/lib/session";
import { Empty, ErrorBanner, rp } from "@/lib/ui";
import { createExpense, deleteExpense } from "../finance-actions";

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
    <>
      <h1>Pengeluaran dan laba</h1>
      <ErrorBanner message={sp.e} />
      {properties.length > 0 && (
        <form action={createExpense} className="card grid">
          <label>
            Properti
            <select name="propertyId" required>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Kamar (kosongkan untuk biaya bersama)
            <select name="roomId">
              <option value="">Biaya bersama properti</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.number}
                </option>
              ))}
            </select>
          </label>
          <label>
            Kategori
            <input name="category" minLength={2} maxLength={60} placeholder="Perbaikan" required />
          </label>
          <label>
            Nominal (Rp)
            <input name="amount" type="number" min={1} required />
          </label>
          <label>
            Tanggal
            <input name="spentOn" type="date" required />
          </label>
          <label>
            Catatan
            <input name="note" maxLength={300} />
          </label>
          <button type="submit">Catat pengeluaran</button>
        </form>
      )}

      {report && (
        <>
          <h2>Laba per kamar</h2>
          <form className="card" method="get">
            <label>
              Periode
              <input name="period" type="month" defaultValue={period} />
            </label>
            <button type="submit">Tampilkan</button>
          </form>
          <p className="muted">
            Pemasukan = pembayaran terkonfirmasi untuk tagihan periode ini. Biaya bersama dibagi
            rata ke semua kamar di properti yang sama.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kamar</th>
                  <th>Pemasukan</th>
                  <th>Biaya kamar</th>
                  <th>Bagian biaya bersama</th>
                  <th>Laba</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.roomId}>
                    <td>{r.number}</td>
                    <td>{rp(r.revenue)}</td>
                    <td>{rp(r.directExpenses)}</td>
                    <td>{rp(r.sharedExpenses)}</td>
                    <td>{rp(r.profit)}</td>
                  </tr>
                ))}
                <tr>
                  <th>Total</th>
                  <th>{rp(report.totals.revenue)}</th>
                  <th colSpan={2}>{rp(report.totals.expenses)}</th>
                  <th>{rp(report.totals.profit)}</th>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2>Daftar pengeluaran</h2>
      {expenses.length === 0 ? (
        <Empty>Belum ada pengeluaran.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Properti</th>
                <th>Kamar</th>
                <th>Kategori</th>
                <th>Nominal</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((x) => (
                <tr key={x.id}>
                  <td>{x.spentOn}</td>
                  <td>{propName.get(x.propertyId) ?? "-"}</td>
                  <td>{x.roomId ? (roomNo.get(x.roomId) ?? "-") : "Bersama"}</td>
                  <td>{x.category}</td>
                  <td>{rp(x.amount)}</td>
                  <td>
                    <form action={deleteExpense}>
                      <input type="hidden" name="id" value={x.id} />
                      <button className="danger" type="submit">
                        Hapus
                      </button>
                    </form>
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
