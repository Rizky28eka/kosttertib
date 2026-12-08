import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Empty, ErrorBanner } from "@/lib/ui";
import { eraseAction } from "./actions";

const TYPE = { export: "Salinan data", erasure: "Hapus akun" } as const;
const STATUS = { completed: "Selesai", rejected: "Ditolak" } as const;
const when = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const requests = can(user.role, "audit.read") ? await trpc.privacy.requests() : null;
  return (
    <>
      <h1>Data pribadi saya</h1>
      <ErrorBanner message={e} />
      <form action="/api/privacy/export" method="post" className="card grid">
        <h2>Unduh salinan data</h2>
        <p className="muted">Berkas JSON berisi data Anda. Masukkan kata sandi untuk memastikan.</p>
        <label>
          Kata sandi
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit">Unduh data saya</button>
      </form>
      <form action={eraseAction} className="card grid">
        <h2>Hapus akun</h2>
        <p className="muted">
          Nama, email, telepon, sesi, dan foto keluhan Anda dihapus dan tidak bisa dikembalikan.
          Catatan tagihan dan pembayaran, bukti bayar, perjanjian yang sudah ditandatangani, dan log
          audit tetap disimpan sebagai arsip.
        </p>
        <label>
          Kata sandi
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <label>
          Saya paham tindakan ini tidak bisa dibatalkan
          <input type="checkbox" required />
        </label>
        <button type="submit" className="danger">
          Hapus akun saya
        </button>
      </form>
      {requests && (
        <>
          <h2>Catatan permintaan data</h2>
          {requests.length === 0 ? (
            <Empty>Belum ada permintaan.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Pengguna</th>
                    <th>Jenis</th>
                    <th>Hasil</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(({ request: r, userName }) => (
                    <tr key={r.id}>
                      <td>{when.format(r.createdAt)}</td>
                      <td>{userName}</td>
                      <td>{TYPE[r.type]}</td>
                      <td>{STATUS[r.status]}</td>
                      <td>{r.note || "-"}</td>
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
