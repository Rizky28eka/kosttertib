import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import {
  requestAdjustment,
  reviewAdjustment,
  runLateFees,
  updateSettings,
} from "../finance-actions";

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
    <>
      <h1>Denda dan keringanan</h1>
      <ErrorBanner message={e} />

      {settings && (
        <form action={updateSettings} className="card grid">
          <h2>Aturan denda dan tarif</h2>
          <label>
            Denda per hari terlambat (Rp)
            <input
              name="lateFeePerDay"
              type="number"
              min={0}
              defaultValue={settings.lateFeePerDay}
            />
          </label>
          <label>
            Batas denda per tagihan (Rp)
            <input name="lateFeeCap" type="number" min={0} defaultValue={settings.lateFeeCap} />
          </label>
          <label>
            Tarif listrik per kWh (Rp)
            <input
              name="electricityRate"
              type="number"
              min={0}
              defaultValue={settings.electricityRate}
            />
          </label>
          <label>
            Tarif air per m³ (Rp)
            <input name="waterRate" type="number" min={0} defaultValue={settings.waterRate} />
          </label>
          <button type="submit">Simpan aturan</button>
        </form>
      )}

      {can(user.role, "invoice.generate") && (
        <form action={runLateFees} className="card">
          <p className="muted">
            Denda dihitung otomatis setiap hari pukul 09.00 WIB. Tombol ini menjalankannya sekarang;
            hasilnya sama bila dijalankan berulang pada hari yang sama.
          </p>
          <button type="submit">Hitung denda sekarang</button>
        </form>
      )}

      {canRequest && unpaid.length > 0 && (
        <form action={requestAdjustment} className="card grid">
          <h2>Ajukan keringanan</h2>
          <p className="muted">Pengajuan berlaku setelah disetujui pemilik.</p>
          <label>
            Tagihan
            <select name="invoiceId" required>
              {unpaid.map(({ invoice: i, roomNumber, tenantName }) => (
                <option key={i.id} value={i.id}>
                  {i.period} kamar {roomNumber} {tenantName} (denda {rp(i.lateFee)}, total{" "}
                  {rp(i.total)})
                </option>
              ))}
            </select>
          </label>
          <label>
            Jenis
            <select name="kind">
              <option value="waive_late_fee">Hapus denda</option>
              <option value="discount">Potongan</option>
            </select>
          </label>
          <label>
            Nominal (Rp)
            <input name="amount" type="number" min={1} required />
          </label>
          <label>
            Alasan
            <input name="reason" minLength={5} maxLength={300} required />
          </label>
          <button type="submit">Ajukan</button>
        </form>
      )}

      {adjustments && (
        <>
          <h2>Pengajuan keringanan</h2>
          {adjustments.length === 0 ? (
            <Empty>Belum ada pengajuan.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Jenis</th>
                    <th>Nominal</th>
                    <th>Alasan</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.createdAt.toLocaleDateString("id-ID")}</td>
                      <td>{KIND[a.kind]}</td>
                      <td>{rp(a.amount)}</td>
                      <td>{a.reason}</td>
                      <td>
                        <Badge
                          tone={
                            a.status === "approved"
                              ? "ok"
                              : a.status === "rejected"
                                ? "bad"
                                : "warn"
                          }
                        >
                          {STATUS[a.status]}
                        </Badge>
                      </td>
                      <td>
                        {a.status === "pending" && (
                          <div className="row-actions">
                            {(["approve", "reject"] as const).map((d) => (
                              <form key={d} action={reviewAdjustment}>
                                <input type="hidden" name="id" value={a.id} />
                                <input type="hidden" name="decision" value={d} />
                                <button
                                  className={d === "reject" ? "danger" : undefined}
                                  type="submit"
                                >
                                  {d === "approve" ? "Setujui" : "Tolak"}
                                </button>
                              </form>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
