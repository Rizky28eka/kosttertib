import { can } from "@kosttertib/shared";
import { VA_BANKS } from "@/server/integrations/midtrans";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { reviewPayment, submitPayment } from "../actions";
import { createQris, createVa, simulateQris } from "./qris";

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
    <>
      <h1>Pembayaran</h1>
      <ErrorBanner message={e} />
      {unpaid.length > 0 && (
        <form action={submitPayment} className="card grid" encType="multipart/form-data">
          <label>
            Tagihan
            <select name="invoiceId" required>
              {unpaid.map(({ invoice: i, roomNumber }) => (
                <option key={i.id} value={i.id}>
                  {i.period} kamar {roomNumber} ({rp(i.total)})
                </option>
              ))}
            </select>
          </label>
          <label>
            Nominal (Rp)
            <input name="amount" type="number" min={1} required />
          </label>
          <label>
            Cara
            <select name="method">
              <option value="transfer">Transfer (wajib bukti)</option>
              {user.role === "manager" && <option value="cash">Tunai</option>}
            </select>
          </label>
          <label>
            Bukti (JPG/PNG/PDF, maks 5 MB)
            <input
              name="proof"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </label>
          <label>
            Catatan
            <input name="note" maxLength={300} />
          </label>
          <button type="submit">Kirim pembayaran</button>
        </form>
      )}
      {simulation && qris && (
        <form action={simulateQris} className="card">
          <h2>{bank ? `Virtual account ${bank.toUpperCase()} simulasi` : "QRIS simulasi"}</h2>
          <p>Bukan kode pembayaran sungguhan. Tidak ada uang yang berpindah.</p>
          <p>
            <code>{kode}</code>
          </p>
          {until && (
            <p>
              Berlaku sampai {new Date(until).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}{" "}
              WIB
            </p>
          )}
          <input type="hidden" name="id" value={qris} />
          <button type="submit">Simulasikan pembayaran berhasil</button>
        </form>
      )}
      {simulation && unpaid.length > 0 && (
        <form action={createQris} className="card grid">
          <label>
            Bayar dengan QRIS (simulasi)
            <select name="invoiceId" required>
              {unpaid.map(({ invoice: i, roomNumber }) => (
                <option key={i.id} value={i.id}>
                  {i.period} kamar {roomNumber}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Buat kode QRIS</button>
        </form>
      )}
      {simulation && unpaid.length > 0 && (
        <form action={createVa} className="card grid">
          <label>
            Bayar dengan virtual account (simulasi)
            <select name="invoiceId" required>
              {unpaid.map(({ invoice: i, roomNumber }) => (
                <option key={i.id} value={i.id}>
                  {i.period} kamar {roomNumber}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bank
            <select name="bank">
              {VA_BANKS.map((b) => (
                <option key={b} value={b}>
                  {b.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Buat nomor VA</button>
        </form>
      )}
      {payments.length === 0 ? (
        <Empty>Belum ada pembayaran.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Periode</th>
                <th>Kamar</th>
                <th>Nominal</th>
                <th>Bukti</th>
                <th>Status</th>
                {review && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {payments.map(({ payment: p, period, roomNumber }) => (
                <tr key={p.id}>
                  <td>{p.createdAt.toLocaleDateString("id-ID")}</td>
                  <td>{period}</td>
                  <td>{roomNumber}</td>
                  <td>
                    {rp(p.amount)} {p.autoMatched && <Badge tone="ok">cocok</Badge>}
                  </td>
                  <td>
                    {p.proofFileId ? (
                      <a href={`/api/files/${p.proofFileId}`} target="_blank" rel="noreferrer">
                        Lihat
                      </a>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    <Badge
                      tone={
                        p.status === "confirmed" ? "ok" : p.status === "rejected" ? "bad" : "warn"
                      }
                    >
                      {LABEL[p.status]}
                    </Badge>
                  </td>
                  {review && (
                    <td>
                      {p.status === "pending" && (
                        <div className="row-actions">
                          <form action={reviewPayment}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="decision" value="confirm" />
                            <button type="submit">Konfirmasi</button>
                          </form>
                          <form action={reviewPayment}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="decision" value="reject" />
                            <input
                              name="note"
                              placeholder="Alasan penolakan"
                              required
                              aria-label="Alasan penolakan"
                            />
                            <button className="danger" type="submit">
                              Tolak
                            </button>
                          </form>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
